import { programPlan } from "./src/domain/courses.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { handle } from "./tests/artifact.ts";
import "./tests/sculpture-unit.ts";

const valid = {
  organization: "테스트",
  name: "담당자",
  phoneNumber: "01012345678",
  budget: "미정",
  details: "<!channel> 강의 문의",
  program: "vibe",
  agreement: "on",
};
function post(
  data: unknown,
  send: typeof fetch,
  origin = "https://example.org",
) {
  return handle(
    new Request("https://example.org/api/inquiry", {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify(data),
    }),
    send,
    { put: async () => {} },
  );
}
test("기존 교육 문의 API로 AI 접수 정보만 전달", async () => {
  let captured: [string, Record<string, string>] | undefined;
  const response = await post(
    { ...valid, webhook: "ignore" },
    async (url, options) => {
      assert.equal(options?.redirect, "manual");
        captured = [String(url), JSON.parse(String(options?.body))];
      return Response.json({ success: true });
    },
  );
  assert.equal(response.status, 200);
  assert.ok(captured);
  const [url, data] = captured;
  assert.equal(url, "https://www.youthfinlab.com/api/education-inquiry");
  assert.equal(data.phoneNumber, "비공개");
  assert.equal(data.target, "🔵 PROVE AI 강의 | 웹 제작 입문자");
  assert.match(data.details, /PROVE.*스테이지/);
  for (const v of [valid.organization, valid.name, valid.details, "010-1234-5678", valid.budget]) assert.ok(!JSON.stringify(data).includes(v));
  assert.ok(!("webhook" in data));
});
test("동의 누락·입력 오류·타 출처 요청 차단", async () => {
  let calls = 0;
  const send = async () => {
    calls++;
    throw Error("unexpected request");
  };
  for (const change of [
    { agreement: false },
    { program: "9" },
    { details: " " },
    { phoneNumber: "123" },
    { name: 42 },
    { details: "a".repeat(1001) },
  ]) {
    assert.equal((await post({ ...valid, ...change }, send)).status, 400);
  }
  assert.equal((await post(valid, send, "https://other.example")).status, 403);
  assert.equal(calls, 0);
});
test("상위 API 실패를 성공으로 표시하지 않음", async () => {
  for (const send of [
    async () => Response.json({ success: false }),
    async () => new Response("fail", { status: 500 }),
    () => {
      throw Error();
    },
  ]) {
    assert.equal((await post(valid, send)).status, 502);
  }
});

import { createHash } from "node:crypto";
import { courses, consultation } from "./src/domain/courses.ts";
import { COMPANY } from "./brand.ts";

test("배포 HTML과 CSP 해시, 공용 사업자 정보, 검색 제외", async () => {
  const res = await handle(new Request("https://example.org/"));
  const html = await res.text();
  assert.equal(res.status, 200);
  assert.match(res.headers.get("x-robots-tag") ?? "", /noindex/);
  for (const field of [
    "email",
    "representative",
    "registrationNumber",
    "womenEnterpriseCertificate",
    "address",
  ] as const) {
    assert.ok(html.includes(COMPANY[field]), field);
  }
  assert.doesNotMatch(html, /{{\w+}}|undefined/);
  const csp = res.headers.get("content-security-policy");
  assert.ok(csp);
  assert.ok(!csp.includes("unsafe-inline"));
  for (const tag of ["script", "style"]) {
    const content = html.split("<" + tag + ">")[1].split("</" + tag + ">")[0];
    assert.ok(content.length > 100);
    assert.doesNotMatch(
      content,
      /\r/,
      "브라우저의 HTML 줄바꿈 정규화와 CSP 해시 일치",
    );
    assert.ok(
      csp.includes(createHash("sha256").update(content).digest("base64")),
    );
  }
});

for (const item of [...courses, consultation]) {
  test("선택한 강의와 일치하는 대상 및 강의명 전달 " + item.id, async () => {
    let captured: Record<string, string> | undefined;
    const res = await post({ ...valid, program: item.id }, async (_, init) => {
      captured = JSON.parse(String(init?.body));
      return Response.json({ success: true });
    });
    assert.equal(res.status, 200);
    assert.ok(captured);
    assert.equal(captured.target, `🔵 PROVE AI 강의 | ${item.target}`);
    const category = "group" in item ? item.group : "맞춤 상담";
    assert.equal(
      captured.details.split("\n")[0],
      `[PROVE AI 강의 문의 · 스테이지] ${category}`,
    );
    assert.ok(captured.details.includes(item.title));
  });
}

test("잘못된 요청 및 상한을 초과한 스트림 거절", async () => {
  const origin = "https://example.org";
  let calls = 0;
  async function status(
    path: string,
    method: string,
    body?: BodyInit,
    type = "application/json",
  ) {
    const init: RequestInit & { duplex: "half" } = {
      method,
      body,
      headers: { origin, "content-type": type },
      duplex: "half",
    };
    const response = await handle(
      new Request(origin + path, init),
      async () => {
        calls++;
        throw Error("unexpected request");
      },
    );
    return response.status;
  }
  assert.equal(await status("/missing", "GET"), 404);
  assert.equal(await status("/api/inquiry", "GET"), 405);
  assert.equal(await status("/api/inquiry", "POST", "{"), 400);
  assert.equal(await status("/api/inquiry", "POST", "null"), 400);
  assert.equal(await status("/api/inquiry", "POST", "{}", "text/plain"), 415);
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(6000));
      controller.enqueue(new Uint8Array(2200));
      controller.close();
    },
  });
  assert.equal(await status("/api/inquiry", "POST", stream), 413);
  assert.equal(calls, 0);
});

test("불확실한 결과에서 자동 재시도 및 내부 오류 노출 금지", async () => {
  let calls = 0;
  const response = await post(valid, async () => {
    calls++;
    return new Response("internal error");
  });
  assert.equal(calls, 1);
  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), { success: false });
});

test("프로브 표기와 푸터 사업자 정보 분리", async () => {
  const html = await (await handle(new Request("https://example.org/"))).text();
  const [main, footer] = html.split('<footer id="business"');
  assert.ok(main.includes("PROVE"));
  assert.ok(footer.includes("Prove your ability."));
  assert.ok(main.includes("LEO · 활동명"));
  assert.ok(main.includes('href="#business"'));
  for (const field of [
    "representative",
    "email",
    "registrationNumber",
  ] as const) {
    assert.ok(!main.replace('href="mailto:' + COMPANY.email + '?subject=', '').includes(COMPANY[field]));
    assert.ok(footer.includes(COMPANY[field]));
  }
  assert.doesNotMatch(html, /Loop AI|금융교육 홈페이지/i);
  assert.ok(!html.includes(COMPANY.url));
});

test("페이지 내부 이동 대상 누락 방지", async () => {
  const html = await (await handle(new Request("https://example.org/"))).text();
  for (const [, id] of html.matchAll(/href="#([\w-]+)"/g)) {
    assert.ok(html.includes('id="' + id + '"'), id);
  }
});

test("하단 메뉴의 이동 순서와 초기 선택은 한 곳으로 유지", async () => {
  const html = await (await handle(new Request("https://example.org/"))).text();
  const dock = html.split('<nav class="dock"')[1].split("</nav>")[0];
  assert.deepEqual(
    [...dock.matchAll(/href="[#/](\w+)"/g)].map((m) => m[1]),
    ["top", "courses", "work", "instructor", "contact"],
  );
  assert.equal(dock.match(/aria-current="location"/g)?.length, 1);
  assert.equal(dock.match(/<svg /g)?.length, 5);
});

test("글라스 적용 영역과 접근성 대체 스타일", async () => {
  const res = await handle(new Request("https://example.org"));
  const page = await res.text();
  assert.equal(
    page
      .split("</style>")[1]
      .split("<script>")[0]
      .match(/data-refract/g)?.length,
    2,
  );
  for (const setting of [
    "prefers-reduced-motion",
    "prefers-reduced-transparency",
    "prefers-contrast",
    "forced-colors",
    "prefers-color-scheme",
    "color-scheme: only light",
    '<meta name="color-scheme" content="light">',
  ]) {
    assert.ok(page.includes(setting), setting);
  }
  assert.ok(
    res.headers.get("content-security-policy")?.includes("img-src data:"),
  );
  assert.ok(page.includes("feDisplacementMap"));
});

test("보이는 브랜드명, 본문 바로가기와 제목 단계 유지", async () => {
  const page = await (await handle(new Request("https://example.org/"))).text();
  const body = page.split('<body id="top">')[1].split("<script>")[0];
  assert.match(
    body.trimStart(),
    /^<a href="#main" class="skip">본문 바로가기<\/a>/,
  );
  assert.ok(body.includes('<main id="main" tabindex="-1">'));
  assert.match(body, /class="logo"[^>]*aria-label="PROVE 프로브 홈"/);
  const levels = [...body.matchAll(/<h([1-6])\b/g)].map((m) => Number(m[1]));
  assert.equal(levels.filter((level) => level === 1).length, 1);
  let previous = 0;
  for (const level of levels) {
    assert.ok(level <= previous + 1, "h" + previous + " → h" + level);
    previous = level;
  }
});

import { parseInquiry, budgets, limits } from "./src/domain/inquiry.ts";
import { handleInquiry } from "./src/server/inquiry.ts";
import { submitInquiry } from "./src/api/client.ts";
import { inquiryPath } from "./src/api/contract.ts";

test("전송처를 바꿔도 정규화한 원문과 선택한 과정이 전달됨", async () => {
  const input = {
    ...valid,
    organization: "  A & B  ",
    phoneNumber: "010 1234 5678",
  };
  const result = await handleInquiry(
    new Request("https://example.org" + inquiryPath, {
      method: "POST",
      headers: {
        origin: "https://example.org",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    }),
    async (inquiry) => {
      assert.equal(inquiry.organization, "A & B");
      assert.equal(inquiry.details, valid.details);
      assert.equal(inquiry.program.id, valid.program);
      assert.equal(inquiry.phoneNumber, "010-1234-5678");
      return "accepted";
    },
  );
  assert.equal(result.status, 200);
});

test("화면과 서버의 문의 경로, 글자 수 제한, 예산 선택지 일치", async () => {
  const page = await (await handle(new Request("https://example.org/"))).text();
  assert.ok(page.includes('action="' + inquiryPath + '"'));
  for (const [key, max] of Object.entries(limits))
    assert.match(
      page,
      new RegExp('name="' + key + '"[^>]*maxlength="' + max + '"'),
    );
  for (const budget of budgets) {
    assert.ok(page.includes("<option>" + budget + "</option>"));
    assert.ok(parseInquiry({ ...valid, budget }));
  }
  assert.equal(parseInquiry({ ...valid, budget: "unknown" }), null);
  assert.ok(!page.includes("education-inquiry"));
  assert.doesNotMatch(page, /{{>/);
});

test("브라우저 API는 접수 확인이 불가능할 때 재전송하지 않음", async () => {
  for (const [status, body, expected] of [
    [200, '{"success":true}', "accepted"],
    [200, "{}", "unknown"],
    [200, "bad", "unknown"],
    [413, "", "invalid"],
    [502, "", "unknown"],
  ] as const) {
    let calls = 0;
    const outcome = await submitInquiry(valid, async (path, init) => {
      calls++;
      if (path !== inquiryPath || init?.method !== "POST")
        return Response.json({}, { status: 400 });
      return new Response(body, { status });
    });
    assert.equal(outcome, expected);
    assert.equal(calls, 1);
  }
});

test("번들에 두 MIT 고지를 포함하고 모의 전송 코드는 제외", async () => {
  const html = await (await handle(new Request("https://example.org/"))).text();
  const script = html.split("<script>")[1].split("</script>")[0];
  assert.equal(script.match(/MIT License/g)?.length, 2);
  assert.ok(
    script.includes("Peilin Wu") && script.includes("Jaume Cortés Monzón"),
  );
  assert.ok(!script.includes("simulated failure"));
});

test("PROVE 로고와 하단 메뉴에 루프 블루 테마 적용", async () => {
  const html = await (await handle(new Request("https://example.org/"))).text();
  const header = html.split("<header>")[1].split("</header>")[0];
  assert.ok(header.includes('src="/assets/prove.svg"'));
  assert.match(header, /aria-label="PROVE 프로브 홈"/);
  assert.match(html, /--loop-blue: #293fe5/);
  assert.doesNotMatch(html, /--green:|#00634c|#dcfa73/i);
  assert.ok(html.includes('href="/assets/prove.svg"'));
  assert.ok(html.includes("PretendardVariable.woff2") && html.includes("font-display: swap"));
});

test("상단 그래픽과 교육 과정만 표시하고 폐지된 자동화 요청은 거절", async () => {
  const html = await (await handle(new Request("https://example.org/"))).text();
  assert.match(html, /class="sculpture"[^>]*>\s*<canvas/);
  assert.doesNotMatch(
    html,
    /업무 자동화|컨설팅|#automation|value="automation"/,
  );
  assert.equal(courses.length, 3);
  let calls = 0;
  const response = await post({ ...valid, program: "automation" }, async () => {
    calls++;
    return Response.json({ success: true });
  });
  assert.equal(response.status, 400);
  assert.equal(calls, 0);
});

import { duration, exampleNotice } from "./src/domain/courses.ts";
import { readFileSync } from "node:fs";
const readPage = (path: string, method = "GET") =>
  handle(new Request("https://example.org" + path, { method }));
test("과정별 독립 URL, 시간 합계, 실습과 문의 링크", async () => {
  const home = await (await readPage("/")).text();
  for (const c of courses) {
    const path = "/courses/" + c.id;
    assert.ok(home.includes('href="' + path + '"'));
    const res = await readPage(path);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("x-robots-tag") ?? "", /noindex/);
    const html = await res.text();
    for (const item of [
      c.title,
      c.result,
      c.review,
      c.tools,
      c.prep,
      c.audience,
      duration(c) + "분 예시",
      ...c.steps.map((s) => s[2]),
      'data-course="' + c.id + '"',
      'href="/#courses"',
      'href="#contact"',
      'href="/PROVE-AI.pdf"',
    ])
      assert.ok(html.includes(item), item);
    assert.ok(!html.includes("__CONTENT__"));
    assert.equal(await (await readPage(path, "HEAD")).text(), "");
  }
  assert.equal((await readPage("/courses/automation")).status, 404);
  assert.equal((await readPage("/constructor")).status, 404);
});
test("작업실에 실제 작업과 데모를 구분해 표시", async () => {
  const html = await (await readPage("/work")).text();
  for (const link of [
    "https://www.instagram.com/sogonsoop/",
    "https://www.instagram.com/sogonsoop.storytime/",
    ...courses.map((c) => "/courses/" + c.id),
  ])
    assert.ok(html.includes('href="' + link + '"'));
  for (const id of ["game", "samples", "social", "website"])
    assert.ok(html.includes('id="' + id + '"'));
  assert.match(html, /가상 행사/);
});
test("소개서 파일과 배포된 PDF 바이트 일치", async () => {
  const path = "/PROVE-AI.pdf";
  const r = await readPage(path);
  assert.equal(r.headers.get("content-type"), "application/pdf");
  assert.deepEqual(
    Buffer.from(await r.arrayBuffer()),
    readFileSync("PROVE-AI.pdf"),
  );
  assert.equal(
    (await (await readPage(path, "HEAD")).arrayBuffer()).byteLength,
    0,
  );
  assert.equal((await readPage(path, "POST")).status, 404);
});
test("모든 페이지에서 사업자 정보는 푸터에만 표시", async () => {
  for (const path of [
    "/",
    "/work",
    ...courses.map((c) => "/courses/" + c.id),
  ]) {
    const html = await (await readPage(path)).text();
    const footer = html.match(/<footer id="business"[\s\S]*?<\/footer>/)?.[0];
    assert.ok(footer, path);
    assert.ok(!html.includes(COMPANY.name), path);
    assert.ok(footer.includes(COMPANY.email), path);
    assert.ok(html.includes('<a href="#business">PROVE 운영 사업자'), path);
    assert.ok(html.includes("교육 대상과 예상 인원"), path);
    assert.ok(html.includes("mailto:contact@proveailab.dev?subject="), path);
    assert.ok(html.includes("견적 요청 보내기"), path);
    assert.ok(html.includes("견적과 계약은 별도로 진행합니다"), path);
    const outside = html.replace(footer, "");
    for (const field of [
      "representative",
      "registrationNumber",
      "address",
      "womenEnterpriseCertificate",
    ] as const) {
      assert.ok(footer.includes(COMPANY[field]), path + field);
      assert.ok(!outside.includes(COMPANY[field]), path + field);
    }
    assert.ok(!outside.includes(COMPANY.url), path);
    assert.doesNotMatch(outside, /youth(?:<br>|\s)*finlab/i);
  }
});
import { html as brochure } from "./brochure.ts";
test("소개서 원본에는 활동명과 교육 상담 이메일만 사용", () => {
  assert.ok(brochure.includes("레오"));
  assert.ok(brochure.includes(COMPANY.email));
  for (const field of [
    "name",
    "representative",
    "registrationNumber",
    "address",
    "womenEnterpriseCertificate",
  ] as const)
    assert.ok(!brochure.includes(COMPANY[field]), field);
});
test("세 입문 수업의 첫 질문과 120분 실습이 홈, 과정, 소개서에서 일치", async () => {
  const home = await (await readPage("/")).text();
  for (const course of courses) {
    const page = await (await readPage("/courses/" + course.id)).text();
    assert.equal(duration(course), 120);
    assert.match(course.steps[0][2], /AI 대화창.*“.+”/);
    for (const text of [
      course.title,
      course.description,
      course.result,
      ...course.steps.map((s) => s[1]),
    ])
      assert.ok(home.includes(text), text);
    for (const text of [
      course.title,
      course.prep,
      course.tools,
      course.review,
      exampleNotice,
      ...course.steps.flatMap(([, name, body]) => [name, body]),
    ]) {
      assert.ok(page.includes(text), text);
      assert.ok(brochure.includes(text), text);
    }
  }
});

test("공식 도메인만 운영 문구와 검색 허용, 두 스테이지는 검색 제외", async () => {
  for (const host of [
    "proveailab.dev",
    "stage.proveailab.dev",
    "ai-stage.youthfinlab.com",
    "prove-ai-production.pages.dev",
  ]) {
    const origin = "https://" + host;
    const live = host === "proveailab.dev";
    const response = await handle(new Request(origin));
    const html = await response.text();
    assert.equal(html.includes("스테이지 미리보기"), !live);
    assert.equal(html.includes("noindex"), !live);
    assert.equal(
      response.headers.get("x-robots-tag")?.includes("noindex"),
      !live,
    );
    assert.ok(html.includes("접수 시점부터 30일간 보관한 후 자동 파기"));
    assert.ok(!html.includes("__STAGE_NOTICE__"));
    assert.equal(response.headers.get("cache-control"), "no-transform");
    assert.ok(html.includes("mailto:contact@proveailab.dev"));
    let details = "";
    const res = await handle(
      new Request(origin + "/api/inquiry", {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify(valid),
      }),
      async (_, init) => {
        details = JSON.parse(String(init?.body)).details;
        return Response.json({ success: true });
      },
      { put: async () => {} },
    );
    assert.equal(res.status, 200);
    assert.equal(details.includes("스테이지"), !live);
    assert.ok(details.includes("PROVE AI 강의 문의"));
  }
});

test("기관 선택 시간은 입문 포함 2·6·16시간이며 상세와 PDF가 일치", async () => {
  for (const course of courses) {
  const {formats,extension}=programPlan(course.id);
  const page = await (await readPage("/courses/"+course.id)).text();
  const total = (n:number) => duration(course)/60 + extension.slice(0,n).reduce((a,[h])=>a+h,0);
  assert.deepEqual([total(0), total(2), total(3), total(7)], [2,6,8,16]);
  for(const [h,k,v] of formats) {
    assert.ok(page.includes(`value="${h}">${h}시간 · ${k}`));
    assert.ok(page.includes(v) && brochure.includes(v));
  }
  for(const [,k,v] of extension) assert.ok([page, brochure].every(x=>x.includes(k)&&x.includes(v)));
  }
});

test("공식 링크 미리보기와 과정별 대표 주소", async () => {
  const page = await (await readPage("/courses/video")).text();
  assert.ok(page.includes('rel="canonical" href="https://proveailab.dev/courses/video"'));
  assert.ok(!/__URL__|__TITLE__|__DESCRIPTION__/.test(page));
  const image = await readPage("/prove-share.png");
  assert.equal(image.headers.get("content-type"),"image/png");
  const bytes = new DataView(await image.arrayBuffer());
  assert.deepEqual([bytes.getUint32(16),bytes.getUint32(20)],[1200,630]);
});

test("운영 원문은 KV에만 30일 저장하고 알림에는 무작위 접수번호만 연결", async () => {
  const origin="https://proveailab.dev";
  const req=()=>new Request(origin+"/api/inquiry",{method:"POST",headers:{origin,"Content-Type":"application/json"},body:JSON.stringify(valid)});
  let key="", calls=0;
  const send: typeof fetch=async (_,init)=>{
    calls++;
    const body=String(init?.body);
    assert.ok(key && body.includes(key) && body.includes("prove-ai-inquiries-production"));
    assert.ok(!body.includes(valid.details));
    return Response.json({success:true});
  };
  assert.equal((await handle(req(),send)).status,502);
  assert.equal((await handle(req(),send,{put:async()=>{throw Error("storage")}})).status,502);
  assert.equal(calls,0);
  const now=Math.floor(Date.now()/1000);
  const res=await handle(req(),send,{put:async(k,value,{expiration})=>{
    key=k;
    assert.match(k,/^\d{4}-\d{2}-\d{2}-[0-9a-f-]{36}$/);
    const item=JSON.parse(value);
    assert.equal(item.phoneNumber,"010-1234-5678");
    assert.equal(item.details,valid.details);
    assert.equal(Date.parse(item.expiresAt),expiration*1000);
    assert.equal(Date.parse(item.receivedAt), (expiration-2592000)*1000);
    assert.ok(expiration>=now+2592000 && expiration<=Math.floor(Date.now()/1000)+2592000);
  }});
  assert.equal(res.status,200);
  assert.equal(calls,1);
  assert.equal((await handle(new Request(origin+"/"+key))).status,404);
});

test("PROVE 운영 사이트맵과 검색 정보에 공개 경로만 사용",async()=>{
  const base="https://proveailab.dev";
  const read=(path:string,origin=base)=>handle(new Request(origin+path));
  const xml=await (await read("/sitemap.xml")).text();
  assert.equal(xml.match(/<loc>/g)?.length,5);
  for(const path of ["/","/work",...courses.map(c=>"/courses/"+c.id)]){
    assert.ok(xml.includes("<loc>"+base+path+"</loc>"));
    const html=await (await read(path+"?name=private_test")).text();
    assert.equal(html.includes("naver-site-verification"), path === "/");
    const schema=JSON.parse(html.split('<script type="application/ld+json">')[1].split('</script>')[0]);
    assert.equal(schema.url,base+path);
    assert.equal(schema["@type"],path.startsWith("/courses/")?"Course":path==="/"?"WebSite":"CollectionPage");
    assert.doesNotMatch(html,/private_test|googletagmanager|google-analytics\.com/);
  }
  assert.ok((await (await read("/robots.txt")).text()).includes("Sitemap: "+base+"/sitemap.xml"));
  assert.equal((await read("/sitemap.xml","https://stage.proveailab.dev")).status,404);
  assert.doesNotMatch(xml,/stage|api|youthfinlab/);
});

test("프롬프트 단계별 복사와 TXT 다운로드",async()=>{
  const url="https://proveailab.dev/prompts/wedding-invitation";
  const read=(suffix="",method="GET")=>handle(new Request(url+suffix,{method}));
  const res=await read(),html=await res.text();
  assert.equal(res.status,200);
  assert.equal(html.match(/data-source="p/g)?.length,5);
  const txt=await read(".txt");
  assert.match(txt.headers.get("content-disposition")!,/attachment/);
  assert.ok(html.includes((await txt.text()).trim().replaceAll("&","&amp;")));
  assert.equal(await (await read("","HEAD")).text(),"");
  assert.equal((await read("/")).status,301);
  assert.equal((await read("-unknown")).status,404);
  assert.equal((await read("","POST")).status,404);
});

test("교육 중계 리디렉션은 따라가지 않고 실패로 처리", async () => {
  let calls = 0;
  const response = await post(valid, async (_, options) => {
    calls++;
    if (options?.redirect !== "manual") return Response.json({success:true});
    return Response.redirect("https://example.org/",307);
  });
  assert.equal(calls,1);
  assert.equal(response.status,502);
});
