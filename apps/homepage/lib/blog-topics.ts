import type { BlogPost } from "@/app/blog/types";

export const topics = [
  {
    slug: "school",
    name: "청소년 금융교육",
    match:
      /청소년|초등|중학생|고등학|중학교|고3|자유학기|학교폭력|지역아동센터|보육원/,
    intro:
      "학교와 청소년기관에서 진행한 금융수업을 모았습니다. 자유학기제 수업부터 고3을 위한 금융사기 예방 교육까지 학년과 수업 목적에 맞는 사례를 찾아보세요.",
    question: "학교 수업은 어떻게 준비하나요?",
    tip: "참여 학년과 학급 수, 한 차시의 길이를 먼저 정해 보세요. 처음 용돈을 관리하는 학생과 첫 월급을 앞둔 학생에게는 서로 다른 연습이 필요합니다. 학생들이 직접 결정해 볼 상황을 한 가지 골라 문의에 적어 주세요.",
  },
  {
    slug: "young-adults",
    name: "청년 금융교육",
    match: /청년|자활센터|자립준비|보호종료/,
    intro:
      "청년센터와 자립 지원 기관의 금융교육 사례를 모았습니다. 생활비 관리, 금융사기 예방, 일대일 재무상담을 어떤 상황에 활용했는지 살펴보세요.",
    question: "그룹 수업과 개인 상담은 어떻게 고르나요?",
    tip: "첫 독립을 앞둔 참여자들이 월세와 생활비를 함께 계산해 보는 활동은 그룹 수업으로 기획해 보세요. 개인별 수입이나 부채처럼 공개하기 어려운 이야기는 별도 상담 시간을 두는 편이 좋습니다.",
  },
  {
    slug: "workplace",
    name: "기업 임직원 금융교육",
    match: /임직원|사회초년|신입사원|직장인|기업교육|기업 금융|사내|연금교육/,
    intro:
      "신입사원 입문교육부터 직장인 연말정산과 퇴직연금 특강까지, 기업이 임직원을 위해 마련한 금융교육 사례를 소개합니다.",
    question: "사내 특강의 주제를 어떻게 정하나요?",
    tip: "급여명세서를 처음 받는 신입사원과 퇴직을 준비하는 직원의 질문을 구분해 보세요. 사전에 익명으로 질문을 받아 공통 주제를 고르면 한정된 특강 시간에 무엇을 다룰지 정하기 쉽습니다.",
  },
];

export function topicFor(post: BlogPost) {
  return topics.find((t) => t.match.test(post.title));
}

export const summaries: Record<string, string> = {
  "223913469581":
    "청소년 금융캠프에서 모의투자, 보드게임, 역할극을 활용해 학생들이 돈을 어떻게 쓰고 계획할지 직접 결정해 본 사례입니다. 학교 경제동아리와 방학 워크숍을 준비할 때 참고하세요.",
  "224047961899":
    "한국자활복지개발원과 함께 청년의 월급 관리와 예산 설계부터 연금·ISA 기초, 경제신문 읽기까지 연결한 과정입니다. 기관과 교육 일정을 조율하고 수업을 구성한 과정을 소개합니다.",
  "224137616065":
    "당진과 홍성 청년센터의 경제신문 활용 수업과 한국자활복지개발원의 15회 자산형성 과정을 소개합니다. 청년을 위한 참여형 금융교육을 기획할 때 비교해 보세요.",
};
export function excerpt(post: BlogPost) {
  if (summaries[post.id]) return summaries[post.id];
  const text = post.description
    .replace(/<[^>]*>/g, " ")
    .replace(
      /&(?:nbsp|amp|quot|lt|gt|#39);/g,
      (entity) =>
        ({
          "&nbsp;": " ",
          "&amp;": "&",
          "&quot;": '"',
          "&lt;": "",
          "&gt;": "",
          "&#39;": "'",
        })[entity] ?? " "
    )
    .replace(/\s+/g, " ")
    .trim();
  return text.length > 145
    ? Array.from(text).slice(0, 142).join("").trimEnd() + "…"
    : text || post.title;
}

export function related(post: BlogPost, posts: BlogPost[]) {
  const topic = topicFor(post);
  const candidates = posts.filter((p) => topicFor(p) === topic);
  const index = candidates.findIndex((p) => p.id === post.id);
  return candidates
    .slice(index + 1)
    .concat(candidates.slice(0, index))
    .slice(0, 3);
}
