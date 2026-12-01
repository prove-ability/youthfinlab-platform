// SmartEditor desktop viewer 1.78.1 author sizes. Store numbers only, never raw CSS.
// https://editor-static.pstatic.net/v/basic/1.78.1/css/se.viewer.desktop.css
const sizes = new Set([11, 13, 15, 16, 19, 24, 26, 28, 30, 32, 34, 38, 45]);
export function sourceFontSize($, node, inherited) {
  const element = $(node);
  const style = element.attr("style") || "";
  const matches = [
    ...style.matchAll(
      /(?:^|;)\s*font-size\s*:\s*(\d+(?:\.\d+)?)\s*(px|pt)\s*(?:!important\s*)?(?=;|$)/gi
    ),
  ];
  const match = matches.at(-1);
  if (match) {
    const value =
      Number(match[1]) * (match[2].toLowerCase() === "pt" ? 4 / 3 : 1);
    if (value >= 8 && value <= 96) return Math.round(value * 100) / 100;
  }
  const classes = (element.attr("class") || "").split(/\s+/);
  const explicit = classes.find((name) => /^se-fs-fs\d+$/.test(name));
  if (explicit) {
    const value = Number(explicit.slice(8));
    if (!sizes.has(value))
      throw new Error("Unknown SmartEditor font size: " + explicit);
    return value;
  }
  if (classes.includes("se-fs-")) {
    if (element.closest(".se-cite,.se-caption").length) return 13;
    if (element.closest(".se-quote").length) return 19;
    return 15;
  }
  return inherited;
}
