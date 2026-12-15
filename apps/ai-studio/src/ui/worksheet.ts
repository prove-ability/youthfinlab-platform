import { get } from "./dom";

export function mountWorksheet() {
  const compare = get<HTMLButtonElement>("#compare");
  compare.hidden = false;
  compare.onclick = () => {
    const revised = !get("#draft").hidden;
    get(".sheet").classList.toggle("show-revision", revised);
    get("#draft").hidden = revised;
    get("#revision").hidden = !revised;
    compare.textContent = revised
      ? "AI 초안 다시 보기 ↻"
      : "고쳐 쓴 문장 보기 ↻";
  };
}
