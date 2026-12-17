import { pathToFileURL } from "node:url";
import {
  courses,
  duration,
  processSteps,
  formatNote,
  exampleNotice,
  profile,
} from "./src/domain/courses.ts";
import { COMPANY } from "./brand.ts";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
const logo = readFileSync("src/components/mark.svg", "utf8");
const sheet = (n: number, content: string) =>
  `<section><header><b>${logo} PROVE</b> AI 교육 프로그램</header>${content}<footer>프로브 · 교육 상담　${COMPANY.email}<span>0${n}　/　05</span></footer></section>`;
export const html = `<!doctype html><html lang="ko"><meta charset="utf-8"><title>PROVE 교육 프로그램 소개서</title>
<style>
@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;color:#151e38;font:15px/1.68 "Noto Sans CJK KR",sans-serif;letter-spacing:-.035em;word-break:keep-all}section{position:relative;width:210mm;height:297mm;padding:15mm 17mm;break-after:page;background:linear-gradient(155deg,#eef5ff,white 35%)}section:last-child{break-after:auto}header,footer,header b{display:flex;align-items:center;justify-content:space-between}header,footer{font-size:13px;color:#465373}header b{font:900 23px Arial;letter-spacing:-1px;color:#151e38;gap:7px}svg{width:36px;color:#293fe5}footer{position:absolute;bottom:13mm;left:17mm;right:17mm;border-top:1px solid #ccd4ed;padding-top:12px}h1,h2,h3,p{margin:0}h1{font-size:54px;line-height:1.24;letter-spacing:-.07em;margin:24px 0}h2{font-size:32px;letter-spacing:-.06em;margin:8px 0 12px}h3{margin:26px 0 8px;font-size:18px}em,small,strong{color:#293fe5;font-style:normal}small{display:block;font-weight:bold;margin-top:46px;letter-spacing:.05em}p{color:#3b4863;font-size:16px}aside{background:#edf3ff;border-radius:17px;padding:18px 22px;margin:25px 0 18px;font-size:14px}aside b{display:inline-block;width:78px}article{display:grid;grid-template-columns:60px 142px 1fr;gap:10px;border-top:1px solid #dbe2f2;padding:14px 0;font-size:14px}article b{font-size:15px}.cover{padding:55px 0;position:relative}.cover svg{width:180px;height:145px;position:absolute;right:0;top:78px;transform:rotate(-18deg)}.row{border-top:1px solid #cad3ef;padding:20px 0}.row b{display:block;font-size:20px;margin:4px 0}.row strong{font-size:13px}a{color:inherit}section:last-child aside{background:#293fe5;color:white;font-size:16px}section:last-child article{grid-template-columns:50px 100px 1fr;padding:18px 0}
</style>
${sheet(1, `<div class="cover">${logo}<h1>AI가 처음이라면,<br><em>한 줄부터 써 봐요.</em></h1><p>“책시장에 어울리는 제목을 두 개만 추천해 줘.”<br>AI와 대화하며 아래 세 가지 중 하나를 만들어 봐요.</p></div>${courses.map((c, i) => `<div class="row"><strong>0${i + 1}　 ${c.group}　·　${duration(c)}분 예시</strong><b>${c.title}</b>${c.result}</div>`).join("")}<aside>${formatNote}<br>코딩이나 편집 경험은 필요 없어요. 사용할 계정과 도구, 비용은 수업 전에 함께 확인해요.</aside>`)}
${courses
  .map((c, i) =>
    sheet(
      i + 2,
      `<small>0${i + 1}　 /　 ${c.group}　　 ${duration(c)}분 예시</small><h2>${c.title}</h2><p>${c.description}</p>
<aside>${[
        ["추천 대상", c.audience],
        ["준비물", c.prep],
        ["활용 도구", c.tools],
        ["결과물", c.result],
      ]
        .map(([k, v]) => `<div><b>${k}</b>${v}</div>`)
        .join("")}</aside>
<h3>실습 시간표</h3>${c.steps.map(([t, k, v]) => `<article><strong>${t}분</strong><b>${k}</b><div>${v}</div></article>`).join("")}
<h3>완성 후 함께 확인해요</h3><p>${c.review}</p>`,
    ),
  )
  .join("")}
${sheet(5, `<small>INSTRUCTOR　 /　 강사 소개</small><h2>레오 · LEO <em>　웹 개발자</em></h2><p>${profile}</p><h3>수업 예시 · 해질녘 책시장</h3><p>${exampleNotice} 이 가상 안내문으로 연습합니다. AI에 개인정보를 입력하지 말고, 답에 나온 시간을 원문과 비교하세요.</p><h3>교육 진행 절차</h3>${processSteps.map(([a, b], i) => `<article><strong>0${i + 1}</strong><b>${a}</b><div>${b}</div></article>`).join("")}<aside>교육 문의　 <a href="mailto:${COMPANY.email}">${COMPANY.email}</a><br>기관명과 희망 과정, 일정, 예상 인원을 함께 알려주세요.</aside>`)}
</html>`;
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  mkdirSync("dist-check", { recursive: true });
  writeFileSync("dist-check/brochure.html", html);
}
