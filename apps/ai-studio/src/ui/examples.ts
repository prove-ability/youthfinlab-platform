import { get } from "./dom";
function slides(container: HTMLElement) {
  const items = [...container.querySelectorAll<HTMLElement>(".poster")];
  const show = (index: number) =>
    items.forEach((item, i) => (item.hidden = i !== index));
  show(0);
  return { show, count: items.length };
}
function mountCards(cards: HTMLElement) {
  const { count, show } = slides(cards);
  let current = 0;
  const controls = get(".cards + .pager");
  controls.hidden = false;
  controls.querySelectorAll("button").forEach(
    (button, i) =>
      (button.onclick = () => {
        current = (current + (i ? 1 : -1) + count) % count;
        show(current);
        get(".cards + .pager span").textContent = `${current + 1} / ${count}`;
      }),
  );
}
function mountReel(reel: HTMLElement) {
  const { show } = slides(reel);
  const player = get(".player");
  player.hidden = false;
  const button = get<HTMLButtonElement>(".player button");
  const bar = get<HTMLProgressElement>(".player progress");
  const clock = get(".player span");
  let elapsed = 0,
    start = 0,
    frame = 0,
    scene = 0;
  function tick(now: number) {
    elapsed = Math.min(15, Math.max(0, (now - start) / 1000));
    const next = elapsed < 3 ? 0 : elapsed < 9 ? 1 : 2;
    if (next !== scene) {
      scene = next;
      show(scene);
    }
    bar.value = elapsed;
    clock.textContent = Math.floor(elapsed) + " / 15초";
    if (elapsed < 15) frame = requestAnimationFrame(tick);
    else {
      frame = 0;
      reel.classList.remove("playing");
      button.textContent = "다시 재생";
    }
  }
  function pause() {
    reel.classList.remove("playing");
    cancelAnimationFrame(frame);
    frame = 0;
    button.textContent = "계속 재생";
  }
  button.onclick = () => {
    if (frame) {
      pause();
      return;
    }
    if (elapsed >= 15) elapsed = 0;
    start = performance.now() - elapsed * 1000;
    reel.classList.add("playing");
    button.textContent = "일시정지";
    tick(performance.now());
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && frame) pause();
  });
}
function mountGame(game: HTMLElement) {
  const tiles = get(".tiles"),
    status = get(".game output");
  const icons = [
    ["☀", "태양"],
    ["☾", "달"],
    ["✦", "별"],
    ["❀", "꽃"],
  ];
  let timer: number | undefined;
  function reset() {
    window.clearTimeout(timer);
    timer = undefined;
    tiles.replaceChildren();
    const deck = [...icons, ...icons];
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    let turns = 0,
      pairs = 0,
      first: HTMLButtonElement | null = null;
    status.textContent = "0 / 4쌍 · 0회";
    deck.forEach(([symbol, label], i) => {
      const card = document.createElement("button");
      card.type = "button";
      function hide(el: HTMLButtonElement) {
        el.textContent = "?";
        el.dataset.state = "down";
        el.setAttribute("aria-label", el.dataset.index + "번 카드 뒤집기");
      }
      card.dataset.index = String(i + 1);
      hide(card);
      card.onclick = () => {
        if (timer !== undefined || card.dataset.state !== "down") return;
        card.dataset.state = "open";
        card.textContent = symbol;
        card.setAttribute("aria-label", i + 1 + "번 " + label);
        if (!first) {
          first = card;
          status.textContent = label + " · 다음 카드를 고르세요";
          return;
        }
        const other = first;
        first = null;
        turns++;
        const match = other.textContent === symbol;
        if (match) {
          pairs++;
          for (const el of [card, other]) {
            el.dataset.state = "matched";
            el.setAttribute("aria-disabled", "true");
          }
        } else {
          timer = window.setTimeout(() => {
            hide(other);
            hide(card);
            timer = undefined;
          }, 900);
        }
        status.textContent =
          (pairs === 4 ? "완성!" : label + (match ? " 정답" : " 불일치")) +
          ` · ${pairs} / 4쌍 · ${turns}회`;
      };
      tiles.append(card);
    });
  }
  get(".game .pager button").onclick = reset;
  reset();
  game.hidden = false;
}
export function mountExamples() {
  const reel = document.querySelector<HTMLElement>(".reel");
  const cards = document.querySelector<HTMLElement>(".cards");
  const game = document.querySelector<HTMLElement>(".game");
  if (reel) mountReel(reel);
  if (cards) mountCards(cards);
  if (game) mountGame(game);
}
