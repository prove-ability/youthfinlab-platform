import { programPlan } from "./src/domain/courses.ts";
import {
  courses,
  duration,
  formatNote,
  exampleNotice,
  type Course,
} from "./src/domain/courses.ts";

export const pdf = '<a href="/PROVE-AI.pdf" download>강의 소개서 PDF ↓</a>';
const poster = (headline: string, sub: string, phase = 0) => `
<div class="poster tone${phase}">
<small>BOOK MARKET　/　10.09</small>
<strong>${headline}</strong><span>${sub}</span>
<svg viewBox="0 0 360 206" aria-hidden="true">
<circle cx="180" cy="106" r="92" fill="var(--sun)"/>
<path d="M0 36Q110 27 180 124Q250 27 360 36V206H0" fill="var(--page)"/>
<path d="M0 56Q120 52 180 131Q240 52 360 56M0 78Q120 72 180 138Q240 72 360 78" fill="none" stroke="var(--sky)" stroke-width="2"/>
<path d="M0 99Q106 95 180 148Q254 95 360 99V206H0" fill="var(--hill)"/>
<path d="M0 124Q120 110 180 155Q240 110 360 124M0 152Q120 130 180 162Q240 130 360 152" fill="none" stroke="var(--page)" stroke-width="2"/>
</svg></div>`;
const cover = poster("해질녘<br>책시장", "노을마당　16:00 — 20:00");
const exchange = poster(
  "한 권 주고<br>한 권 받고",
  "책 교환　16:00 — 18:00",
  1,
);
const closing = poster("노을마당에서<br>만나요", "10월 9일　16:00 — 20:00", 3);
const demos = {
  vibe: `<div class="mini">${cover}<details><summary>책 교환 시간</summary>16:00 — 18:00 · 안내대에서 다 읽은 책 한 권을 다른 책으로 바꿔요.</details><details><summary>낭독회 시간</summary>18:00 — 20:00 · 야외 무대에서 마음에 남은 한 문장을 읽어요.</details></div>`,
  video: `<div class="reel">${poster("다 읽은 책,<br>어디로 갈까요?", "해질녘 책시장")}${exchange}${closing}</div>
 <div class="player" hidden><button type="button">재생</button><progress max="15" value="0" aria-label="재생 시간"></progress><span>0 / 15초</span></div>`,
  instagram: `<div class="cards" aria-live="polite" aria-atomic="true">${cover}${exchange}${poster("한 문장씩<br>소리 내어", "야외 낭독회　18:00 — 20:00", 2)}${closing}</div>
 <div class="pager" hidden><button type="button" aria-label="이전 카드">←</button><span>1 / 4</span><button type="button" aria-label="다음 카드">→</button></div>`,
};
const caption = {
  vibe: "행사 페이지에서 프로그램을 펼쳐 시작 시간과 장소를 확인해 보세요.",
  video:
    "재생 버튼을 눌러 소리 없는 영상을 보세요. 첫 3초는 질문, 다음 6초는 책 교환, 마지막 6초는 방문 안내에 씁니다.",
  instagram:
    "게시글 예시　10월 9일 오후 4시부터 8시까지, 노을마당에서 해질녘 책시장이 열려요. 6시까지 다 읽은 책 한 권을 교환하고, 이어지는 야외 낭독회에서 좋아하는 문장을 들려주세요.",
};
function sample(c: Course, gallery = false) {
  return `<section class="wrap block exhibit" id="sample-${c.id}">
<div><div class="byline">실습 예시　/　가상 행사</div><h2>${c.result}</h2>
<p>${caption[c.id]}</p>
<b>다 만들고 확인해 보세요</b><p>${c.review}</p>
<div class="links">${gallery ? `<a href="/courses/${c.id}">${c.group} 수업 보기 →</a>` : '<a href="/work#samples">다른 실습 보기 →</a><a href="#contact">과정 문의하기 ↗</a>'}</div></div>
<div class="demo">${demos[c.id]}</div></section>`;
}
function detail(c: Course) {
  const {formats, extension, setupNote} = programPlan(c.id);
  return `<div data-course="${c.id}">
<div class="wrap block lead"><a class="byline" href="/#${c.id}">← 교육 과정　/　${c.group}</a>
<h1>${c.title}</h1><p>${c.description}</p>
<div class="links"><a class="btn" href="#sample-${c.id}">결과물 보기 ↓</a>${pdf}</div></div>
<section class="wrap block split"><div><h2>기관에 맞는 교육 시간</h2><p>어느 시간을 골라도 첫 질문부터 함께 시작해요.</p><div class="links"><a class="btn" href="#contact">시간 선택하고 문의하기 ↗</a></div></div><ol>${formats.map(([h,k,v])=>`<li><b>${h}시간 · ${k}</b><p>${v}</p></li>`).join("")}</ol></section>
<div class="band"><section class="wrap block split"><div><h2>공통 실습 · 첫 2시간</h2>
<b>${duration(c)}분 예시</b><p>${formatNote}</p>
<dl>${[
    ["추천 대상", c.audience],
    ["준비물", c.prep],
    ["활용 도구 예시", c.tools],
    ["실습 결과물", c.result],
    ["연습용 안내문", exampleNotice],
  ]
    .map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`)
    .join("")}</dl></div>
<ol>${c.steps.map(([t, k, v]) => `<li><b>${k}</b><small>${t}분</small><p>${v}</p></li>`).join("")}</ol>
</section></div>
<section class="wrap block split"><div><h2>6시간과 16시간은<br>이어서 만들어요</h2><p>${setupNote}</p></div><ol>${extension.map(([t,k,v],i)=>`<li><b>${i===0?"6·16시간 공통 · ":i===2?"16시간 첫날 · ":i===3?"둘째 날 · ":""}${k}</b><small>${t}시간</small><p>${v}</p></li>`).join("")}</ol></section>${sample(c)}</div>`;
}
const projects = `<section class="wrap block exhibit" id="website">
<div><div class="byline">레오의 프로젝트　/　바이브 코딩</div>
<h2>금융 교육 홈페이지</h2>
<p>금융 교육을 찾는 학교 담당자가 교육 내용을 살펴보고 강의를 문의할 수 있는 홈페이지입니다. AI와 함께 페이지를 만들고, 작은 화면에서도 과정 소개와 문의 양식이 자연스럽게 이어지도록 다듬었습니다.</p>
<div class="links"><a href="/courses/vibe">웹 제작 수업 보기 →</a></div></div>
<a class="site-art" href="/courses/vibe"><span>웹 제작 수업　→</span><strong>Finance<br>Class</strong><i></i></a></section>`;
const social = `<section id="social" class="wrap block exhibit">
<div><div class="byline">레오의 프로젝트　/　AI 콘텐츠</div>
<h2>소곤숲</h2><p>한국어와 영어로 선보이는 인스타그램 이야기 프로젝트입니다. 언어에 따라 제목과 문장의 리듬이 어떻게 달라지는지 살펴보세요.</p>
<div class="links"><a href="/courses/instagram">인스타그램 수업 보기 →</a></div></div>
<div class="social">
<a href="https://www.instagram.com/sogonsoop/" target="_blank" rel="noopener noreferrer"><small>한국어　↗</small><strong>소곤숲</strong><span>@sogonsoop</span></a>
<a href="https://www.instagram.com/sogonsoop.storytime/" target="_blank" rel="noopener noreferrer" lang="en"><small>English　↗</small><strong>Storytime</strong><span>@sogonsoop.storytime</span></a></div></section>`;
const game = `<section id="game" class="wrap block exhibit">
<div><div class="byline">직접 해 보기　/　바이브 코딩</div>
<h2>노을빛 짝 맞추기</h2>
<p>해질녘 책시장을 주제로 만든 미니 게임입니다. 카드를 두 장씩 뒤집어 같은 그림 네 쌍을 찾아보세요.</p>
<p>“같은 그림은 그대로 두고, 다른 그림은 잠시 후 덮어 줘.” 한 문장을 실제 게임 규칙으로 옮긴 예시입니다.</p>
<div class="links"><a href="/courses/vibe">바이브 코딩 과정 보기 →</a></div></div>
<div class="game" hidden><div class="tiles"></div><div class="pager"><output aria-live="polite"></output><button type="button">다시 섞기</button></div></div><noscript>게임을 하려면 자바스크립트를 켜세요.</noscript></section>`;
const work = `<div class="wrap block lead work-lead"><div class="byline">LEO　/　PROJECTS</div><h1>레오의 작업실</h1>
<p>먼저 미니 게임에서 카드 두 장을 뒤집어 보세요. 그다음 어떤 말로 AI에게 게임 규칙을 설명했는지 읽어 보세요.</p>
<div class="links"><a href="#social">인스타그램 ↓</a><a href="#website">웹사이트 ↓</a><a href="#game">미니 게임 ↓</a><a href="#samples">실습 예시 ↓</a></div></div>
${social}<div class="band">${projects}</div>${game}
<div class="band" id="samples"><div class="wrap block lead"><div class="byline">실습 결과물</div><h2>해질녘 책시장</h2><p>${exampleNotice} 이 가상 행사 안내문으로 만든 예시를 비교해 보세요.</p>
<div class="links">${courses.map((c) => `<a href="#sample-${c.id}">${c.group} ↓</a>`).join("")}</div></div></div>
${courses.map((c) => sample(c, true)).join("")}`;
export function routes(home: string) {
  return {
    "/": {
      title: "학교·기업·공공기관 AI 교육 | 바이브 코딩·AI 영상·인스타그램",
      description:
        "AI가 처음인 분을 위한 학교·기업·공공기관 실습 교육입니다. 바이브 코딩, AI 영상, 인스타그램 카드뉴스 과정을 2시간 특강부터 16시간 프로젝트까지 선택하세요.",
      body: home,
    },
    "/work": {
      title: "레오의 작업실 | AI 교육 실습 결과물과 제작 사례",
      description: "레오의 웹사이트, 미니 게임과 AI 실습 결과물을 살펴보세요.",
      body: work,
    },
    ...Object.fromEntries(
      courses.map((c) => [
        "/courses/" + c.id,
        { title: c.group + " 교육 · " + c.title, description: c.description + " 2시간·6시간·16시간 과정별 실습 순서와 준비물을 확인하세요.", body: detail(c) },
      ]),
    ),
  };
}
