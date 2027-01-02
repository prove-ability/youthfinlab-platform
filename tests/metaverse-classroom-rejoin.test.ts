import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useClassroom, type OxAttempt } from "../apps/metaverse/lib/classroom";
import { useLiveOx } from "../apps/metaverse/components/metaverse/LiveOxPanel";
import type { StudentOxState } from "../packages/utils/src/metaverse/live-ox";

const submit = vi.hoisted(() => vi.fn());
vi.mock("../apps/metaverse/actions/game", () => ({ submitQuizAnswer: submit }));
const onReward = vi.fn();

const sockets: Socket[] = [];
class Socket {
  static OPEN = 1;
  readyState = Socket.OPEN;
  bufferedAmount = 0;
  onmessage?: (event: { data: string }) => void;
  onclose?: (event: { code: number }) => void;
  close = vi.fn(() => { this.readyState = 3; });
  send = vi.fn<(data: string) => void>();
  constructor() { sockets.push(this); }
  receive(packet: object) {
    act(() => { this.onmessage?.({ data: JSON.stringify(packet) }); });
  }
  welcome() { this.receive({ type: "welcome", players: [{ profileId: "me" }] }); }
  get moves() {
    return this.send.mock.calls.map(([data]) => JSON.parse(data)).filter(p => p.type === "move");
  }
  get acks() {
    return this.send.mock.calls.map(([data]) => JSON.parse(data)).filter(p => p.type === "ox-ack").map(p => p.id);
  }
}

const position = { current: { x: 0, y: 0 } };
let room: ReturnType<typeof useClassroom>;
let clock: ReturnType<typeof useLiveOx>;
let root: Root;
function Participant() {
  room = useClassroom(true, "me", "avatar", position);
  clock = useLiveOx(room, onReward);
  return null;
}

function round(): StudentOxState {
  const serverNow = Date.now() + 500;
  return {
    phase: "playing", version: "v1", quizId: "q1", number: 1, prompt: "문제",
    serverNow, startsAt: serverNow - 2000, endsAt: serverNow + 18_000,
    resume: { x: 640, y: 220 }, result: null,
  };
}

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const settle = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

function recovery() {
  const attempt: OxAttempt = {
    quizId: "q1",
    classRound: { id: "a1", readyAt: Date.now() - 30_000, livePad: "X", liveAnswer: "X",
      baseReward: 100, liveExplanation: "해설", signature: "signature" },
  };
  return { type: "ox-recovery", version: "v2", attempts: [attempt] };
}

function recoverTwo(phase: "playing" | "idle") {
  const ws = sockets[0]!;
  const first = { ...recovery().attempts[0]!, number: 1 };
  first.classRound.readyAt = Date.now() - 100_000;
  const second: OxAttempt = {
    quizId: "q2", number: 2,
    classRound: { ...first.classRound, id: "a2", readyAt: Date.now() - 70_000, livePad: "O" },
  };
  const state: StudentOxState = phase === "playing"
    ? { ...round(), version: "v5", number: 5, quizId: "q5", resume: undefined }
    : { phase, version: "end", number: 0, quizId: "", prompt: "", startsAt: 0, endsAt: 0, serverNow: Date.now(), result: null };
  const attempts = [first, second];
  ws.welcome();
  ws.receive({ type: "ox-recovery", version: state.version, attempts });
  ws.receive({ type: "live-ox", state });
  return { ws, attempts, state };
}

describe("participant OX connection recovery", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: 1_000_000 });
    submit.mockReset().mockResolvedValue({ success: true, rewardEarned: 110 });
    onReward.mockClear();
    sockets.length = 0;
    position.current = { x: 960, y: 1100 };
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("WebSocket", Socket);
    vi.stubGlobal("location", new URL("https://class.test/town"));
    vi.stubGlobal("document", Object.assign(new EventTarget(), { hidden: false }));
    vi.stubGlobal("window", Object.assign(new EventTarget(), {
      WebSocket, document, setInterval, clearInterval, setTimeout, clearTimeout,
      requestAnimationFrame: (cb: FrameRequestCallback) => setTimeout(cb, 16),
      cancelAnimationFrame: clearTimeout, HTMLIFrameElement: class {},
    }));
    // The probe renders no DOM nodes. A fragment with event listeners lets
    // React run the real hook, including updates and effect cleanup, in Node.
    const fragment = Object.assign(new EventTarget(), { nodeType: 11, ownerDocument: document });
    root = createRoot(fragment as DocumentFragment);
    act(() => { root.render(createElement(Participant)); });
  });

  afterEach(() => {
    act(() => root.unmount());
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("stops the game and cancels queued receipts when the server settles the class", async () => {
    const { ws, state } = recoverTwo("playing");
    expect(clock.restored).toHaveLength(2);
    ws.receive({ type: "class-ended" });
    ws.receive({ type: "live-ox", state });
    act(() => { window.dispatchEvent(new Event("online")); });
    await settle(7000);
    expect(ws.close).toHaveBeenCalledOnce();
    expect(sockets).toHaveLength(1);
    expect(room.ended).toBe(true);
    expect(room.connected).toBe(false);
    expect(room.ox).toBeNull();
    expect(clock.restored).toEqual([]);
    expect(room.onChat("안녕")).toBe(false);
    expect(submit).not.toHaveBeenCalled();
    expect(onReward).not.toHaveBeenCalled();
  });

  it("uses the presence result after a rejected reconnect without treating network failures as class end", () => {
    const ws = sockets[0]!;
    ws.welcome();
    ws.receive({ type: "live-ox", state: round() });
    act(() => { window.dispatchEvent(new Event("offline")); });
    act(() => { window.dispatchEvent(new Event("online")); });
    act(() => { sockets[1]!.onclose?.({ code: 1006 }); });
    act(() => { room.checkAccess(new Response(null, { status: 503 })); });
    act(() => { room.checkAccess(new Response(null, { status: 403, headers: { "Content-Type": "text/html" } })); });
    expect(room.ended).toBe(false);
    expect(room.ox?.version).toBe("v1");
    act(() => { room.checkAccess(new Response(null, { status: 401 })); });
    advance(7000);
    expect(room.ended).toBe(true);
    expect(room.ox).toBeNull();
    expect(sockets).toHaveLength(2);
  });

  it("stops an open connection when the room denies renewal", async () => {
    const ws = sockets[0]!;
    const renew = vi.fn().mockResolvedValue(new Response(null, { status: 403 }));
    vi.stubGlobal("fetch", renew);
    ws.receive({ type: "welcome", connectionId: "conn", players: [{ profileId: "me" }] });
    for (let i = 0; i < 7; i++) {
      ws.receive({ type: "pong" });
      await settle(40_000);
    }
    expect(renew).toHaveBeenCalledOnce();
    expect(room.ended).toBe(true);
    expect(ws.close).toHaveBeenCalledOnce();
    expect(sockets).toHaveLength(1);
  });

  it("waits for the new snapshot, ignores the old socket and keeps the original deadline", () => {
    const old = sockets[0]!;
    const state = round();
    old.welcome();
    expect(room.connected).toBe(false);
    old.receive({ type: "live-ox", state });
    expect(room.connected).toBe(true);
    const deadline = Date.now() + 18_000;
    expect(room.ox?.endsAt).toBe(deadline);
    position.current = state.resume!;
    room.syncMove.current(state.version);

    act(() => { window.dispatchEvent(new Event("offline")); });
    expect(old.close).toHaveBeenCalledOnce();
    expect(room.connected).toBe(false);
    advance(2000);
    expect(sockets).toHaveLength(1);
    act(() => { window.dispatchEvent(new Event("online")); });
    expect(sockets).toHaveLength(2);
    const next = sockets[1]!;
    next.welcome();
    old.receive({ type: "live-ox", state: { ...state, version: "stale" } });
    act(() => { old.onclose?.({ code: 4001 }); });
    expect(room.connected).toBe(false);
    expect(room.replaced).toBe(false);
    expect(room.ox?.version).toBe(state.version);
    next.receive({ type: "live-ox", state: { ...state, serverNow: state.serverNow + 2000 } });
    expect(room.connected).toBe(true);
    expect(room.ox).toMatchObject({ version: state.version, prompt: state.prompt, resume: state.resume, endsAt: deadline });
    expect(next.moves).toEqual([]);
    room.syncMove.current(state.version);
    expect(next.moves).toEqual([{ type: "move", ...state.resume, version: state.version }]);
  });

  it.each(["playing", "result"] as const)("withholds the spawn point until %s placement", async phase => {
    const ws = sockets[0]!;
    ws.welcome();
    const state = round();
    if (phase === "result") {
      state.phase = phase;
      state.serverNow = state.endsAt + 500;
      state.result = {
        answer: "O", pad: "O", explanation: "해설",
        receipt: { id: "attempt", readyAt: state.endsAt, livePad: "O", liveAnswer: "O",
          baseReward: 100, liveExplanation: "해설", signature: "signature" },
      };
    }
    ws.receive({ type: "live-ox", state });
    room.syncMove.current();
    room.syncMove.current("previous");
    await settle(500);
    expect(ws.moves).toEqual([]);
    expect(room.ox).toMatchObject({ phase, resume: state.resume, result: state.result });
    position.current = room.ox!.resume!;
    room.syncMove.current(state.version);
    expect(ws.moves).toEqual([{
      type: "move", ...state.resume, ...(phase === "playing" && { version: state.version }),
    }]);
  });

  it("restores an earlier answer silently without carrying it into the next question", async () => {
    const ws = sockets[0]!;
    ws.welcome();
    const packet = recovery();
    ws.receive(packet);
    await settle(2100);
    expect(submit).not.toHaveBeenCalled();
    const state = { ...round(), version: "v2", quizId: "q2", number: 2, prompt: "새 문제", resume: undefined };
    ws.receive({ type: "live-ox", state });
    expect(room.ox).toMatchObject({ prompt: "새 문제", result: null });
    expect(room.ox?.resume).toBeUndefined();
    expect(clock.restored).toMatchObject([{ classRound: { id: "a1", livePad: "X" } }]);
    expect(clock.playing).toBe(true);
    expect(clock.locked).toBe(false);
    await settle(2100);
    expect(clock.restored[0]?.reward).toEqual({ amount: 110 });
    expect(clock.reward).toBeUndefined();
    expect(onReward).toHaveBeenCalledWith(expect.objectContaining({ rewardEarned: 110 }), false);
    ws.receive(packet);
    await settle(2100);
    expect(submit).toHaveBeenCalledOnce();
    expect(onReward).toHaveBeenCalledOnce();
    expect(ws.acks).toEqual(["a1", "a1"]);
    ws.receive({ type: "live-ox", state: { ...round(), version: "v3", quizId: "q3", number: 3 } });
    expect(clock.restored).toEqual([]);
  });

  it.each(["idle", "playing"] as const)("recovers only the two answered questions when returning to %s", async phase => {
    submit.mockResolvedValueOnce({ success: true, rewardEarned: 100 })
      .mockResolvedValueOnce({ success: true, rewardEarned: 0 });
    const { ws, attempts, state } = recoverTwo(phase);
    expect(room.ox?.number ?? 0).toBe(state.number);
    expect(clock.locked).toBe(false);
    expect(clock.playing).toBe(phase === "playing");
    await settle(4100);
    expect(submit.mock.calls.map(([input]) => input)).toEqual(
      attempts.map(({ quizId, classRound }) => ({ quizId, classRound, usedHint: false })),
    );
    expect(ws.acks).toEqual(["a1", "a2"]);
    expect(onReward.mock.calls.map(([, current]) => current)).toEqual([false, false]);
    expect(clock.restored).toMatchObject([
      { number: 1, classRound: { id: "a1", livePad: "X" }, reward: { amount: 100 } },
      { number: 2, classRound: { id: "a2", livePad: "O" }, reward: { amount: 0 } },
    ]);
    expect(clock.reward).toBeUndefined();
    act(() => clock.dismissRecovery());
    expect(clock.restored).toEqual([]);
    act(() => { window.dispatchEvent(new Event("offline")); });
    act(() => { window.dispatchEvent(new Event("online")); });
    const next = sockets[1]!;
    next.welcome();
    next.receive({ type: "live-ox", state });
    await settle(4100);
    expect(clock.restored).toEqual([]);
    expect(next.acks).toEqual([]);
    expect(submit).toHaveBeenCalledTimes(2);
    expect(onReward).toHaveBeenCalledTimes(2);
  });

  it("retries only the failed receipt after the teacher ends OX", async () => {
    submit.mockResolvedValueOnce({ success: true, rewardEarned: 100 })
      .mockResolvedValueOnce({ success: false, error: "저장 실패" })
      .mockResolvedValueOnce({ success: true, rewardEarned: 0 });
    const { ws } = recoverTwo("idle");
    await settle(4100);
    expect(room.ox).toBeNull();
    expect(ws.acks).toEqual(["a1"]);
    expect(clock.restored).toMatchObject([
      { number: 1, reward: { amount: 100 } }, { number: 2, reward: { error: "저장 실패" } },
    ]);
    await act(async () => { clock.retry(); });
    expect(submit.mock.calls.map(([input]) => input.classRound.id)).toEqual(["a1", "a2", "a2"]);
    expect(ws.acks).toEqual(["a1", "a2"]);
    expect(onReward).toHaveBeenCalledTimes(2);
    expect(clock.restored[1]?.reward).toEqual({ amount: 0 });
    act(() => clock.dismissRecovery());
    expect(clock.restored).toEqual([]);
  });

  it("does not block a later receipt behind an expired one", async () => {
    submit.mockResolvedValueOnce({ success: false, expired: true, error: "기간 만료" })
      .mockResolvedValueOnce({ success: true, rewardEarned: 0 });
    const { ws } = recoverTwo("idle");
    await settle(4100);
    expect(submit.mock.calls.map(([input]) => input.classRound.id)).toEqual(["a1", "a2"]);
    expect(ws.acks).toEqual(["a2"]);
    expect(onReward).toHaveBeenCalledOnce();
    expect(clock.restored).toMatchObject([
      { number: 1, reward: { expired: true, error: "기간 만료" } },
      { number: 2, reward: { amount: 0 } },
    ]);
    await act(async () => { clock.retry(); });
    expect(submit).toHaveBeenCalledTimes(2);
  });

  it("retries a lost response with the same receipt before grading a newer result", async () => {
    submit.mockRejectedValueOnce(new TypeError("response lost"));
    const ws = sockets[0]!;
    ws.welcome();
    const packet = recovery();
    ws.receive(packet);
    const state = round();
    const receipt = { ...packet.attempts[0]!.classRound, id: "a2", readyAt: state.endsAt };
    ws.receive({ type: "live-ox", state: {
      ...state, phase: "result", version: "v2", quizId: "q2", number: 2, serverNow: state.endsAt + 500,
      result: { pad: "X", answer: "X", explanation: "해설", receipt },
    } });
    await settle(5100);
    expect(submit.mock.calls.map(([input]) => [input.quizId, input.classRound.id]))
      .toEqual([["q1", "a1"], ["q1", "a1"], ["q2", "a2"]]);
    expect(onReward.mock.calls.map(([, current]) => current)).toEqual([false, true]);
    expect(clock.reward).toEqual({ amount: 110 });
  });

  it("keeps an unsuccessful previous claim available for a manual retry", async () => {
    submit.mockResolvedValueOnce({ success: false, error: "저장 실패" });
    const ws = sockets[0]!;
    ws.welcome();
    ws.receive(recovery());
    ws.receive({ type: "live-ox", state: { ...round(), version: "v2", quizId: "q2", number: 2 } });
    await settle(2100);
    expect(clock.restored[0]?.reward).toEqual({ error: "저장 실패" });
    expect(ws.acks).toEqual([]);
    await act(async () => { clock.retry(); });
    expect(clock.restored[0]?.reward).toEqual({ amount: 110 });
    expect(onReward).toHaveBeenCalledOnce();
    expect(submit).toHaveBeenCalledTimes(2);
  });

  it("waits until the mobile tab is visible and reconnects only once on return", () => {
    const ws = sockets[0]!;
    ws.welcome();
    ws.receive({ type: "live-ox", state: round() });
    act(() => {
      Object.assign(document, { hidden: true });
      document.dispatchEvent(new Event("visibilitychange"));
      window.dispatchEvent(new Event("pagehide"));
      window.dispatchEvent(new Event("online"));
    });
    advance(7000);
    expect(ws.close).toHaveBeenCalledOnce();
    expect(sockets).toHaveLength(1);
    expect(room.connected).toBe(false);
    act(() => {
      Object.assign(document, { hidden: false });
      document.dispatchEvent(new Event("visibilitychange"));
      window.dispatchEvent(new Event("pageshow"));
    });
    expect(sockets).toHaveLength(2);
  });

  it("reconnects a silent socket during play even without an offline event", () => {
    const ws = sockets[0]!;
    ws.welcome();
    ws.receive({ type: "live-ox", state: round() });
    advance(5500);
    expect(ws.send.mock.calls.some(([data]) => JSON.parse(data).type === "ping")).toBe(true);
    expect(ws.close).not.toHaveBeenCalled();
    ws.receive({ type: "pong" });
    advance(5900);
    expect(sockets).toHaveLength(1);
    advance(400);
    expect(ws.close).toHaveBeenCalledOnce();
    expect(sockets).toHaveLength(2);
    expect(room.connected).toBe(false);
  });
});
