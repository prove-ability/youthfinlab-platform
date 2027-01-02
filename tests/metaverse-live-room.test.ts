import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  ClassmatePresenceDto, LiveOxQuestion, LiveOxRequest, StudentOxState, TeacherOxResponse,
} from "@repo/utils/metaverse";
import { OX_DURATION_MS, OX_REVIEW_MS } from "../apps/metaverse/lib/ox-timer";
import { LiveOx } from "../apps/metaverse/worker/live-ox";
import { FinplayRoom } from "../apps/metaverse/worker/room.mjs";

type ClosingAttempts = ReturnType<LiveOx["closeOx"]>;

const questions: LiveOxQuestion[] = [
  { id: randomUUID(), prompt: "첫 번째 문제", answer: "X", explanation: "첫 번째 해설", rewardAmount: 1500 },
  { id: randomUUID(), prompt: "두 번째 문제", answer: "O", explanation: "두 번째 해설", rewardAmount: 1200 },
];
const maps = [
  { map: "campus", y: 220, O: 640, X: 1250, outside: 960, centerY: 216 },
  { map: "yeouido", y: 675, O: 790, X: 1120, outside: 965, centerY: 677 },
] as const;

function state(response: TeacherOxResponse) {
  if (!response.success) throw new Error(response.message);
  return response.state;
}

// A fresh instance must reconstruct its state from persisted copies, not
// references still held by the original room and its movement queue.
function storage() {
  const rows = new Map<string, unknown>();
  return {
    kv: {
      get<T>(key: string) { return structuredClone(rows.get(key)) as T | undefined; },
      put: vi.fn((key: string, value: unknown) => { rows.set(key, structuredClone(value)); }),
      delete(key: string) { rows.delete(key); },
    },
    setAlarm: vi.fn(async (_time: number) => {}),
    deleteAlarm: vi.fn(async () => {}),
  };
}

class Peer {
  ended = 0;
  welcome: ClassmatePresenceDto[] = [];
  lastJoin?: ClassmatePresenceDto;
  points: [string, number, number][] = [];
  oxPackets: [string, string][] = [];
  rounds: StudentOxState[] = [];
  recovery: { quizId: string; classRound: { id: string } }[] = [];
  attachment: unknown;
  close = vi.fn();
  send(raw: string) {
    const packet = JSON.parse(raw);
    if (packet.type === "class-ended") this.ended++;
    if (packet.type === "welcome") this.welcome = packet.players;
    if (packet.type === "join") this.lastJoin = packet.player;
    if (packet.type === "points") this.points = packet.points;
    if (packet.type === "live-ox") {
      this.oxPackets.push([packet.type, packet.state.version]);
      this.rounds.push(packet.state);
    }
    if (packet.type === "ox-recovery") {
      this.oxPackets.push([packet.type, packet.version]);
      this.recovery.push(...packet.attempts);
    }
  }
  serializeAttachment(value: unknown) { this.attachment = structuredClone(value); }
  deserializeAttachment() { return structuredClone(this.attachment); }
  get latest() { return this.rounds.at(-1)!; }
}

function classroom(count: number, mapTheme: LiveOxRequest["mapTheme"] = "campus") {
  const peers: Peer[] = [];
  const ctx = {
    storage: storage(),
    getWebSockets: () => peers.filter(peer => !peer.close.mock.calls.length),
    acceptWebSocket: (peer: Peer) => peers.push(peer),
    waitUntil: vi.fn(),
  };
  const env = { SESSION_SECRET: randomUUID() };
  let room = new FinplayRoom(ctx, env);
  const restart = () => {
    const now = Date.now();
    vi.clearAllTimers();
    vi.setSystemTime(now);
    room = new FinplayRoom(ctx, env);
  };
  const join = (id: number) => {
    const actor = { profileId: String(id), nickname: "참가자" + id, x: 960, y: 929 };
    room.fetch(new Request("https://room/socket", {
      headers: { "X-Actor": encodeURIComponent(JSON.stringify(actor)) },
    }));
    return peers.at(-1)!;
  };
  for (let i = 0; i < count; i++) join(i);
  const disconnect = (peer: Peer) => {
    peer.close(); // Exclude the socket from getWebSockets() on a cold restart.
    room.webSocketClose(peer);
  };
  const send = (peer: Peer, payload: object) => room.webSocketMessage(peer, JSON.stringify(payload));
  const move = (peer: Peer, x: number, y: number, version = peer.latest.version) =>
    send(peer, { type: "move", version, x, y });
  const control = async (action: LiveOxRequest["action"], version?: string): Promise<TeacherOxResponse> => {
    const response = await room.fetch(new Request("https://room/teacher-ox", {
      method: "POST", body: JSON.stringify({
        action, version, mapTheme, questions: action === "start" ? questions : undefined,
      }),
    }));
    return response.json();
  };
  const start = async () => {
    const lobby = state(await control("prepare", "idle"));
    return state(await control("start", lobby.version));
  };
  const request = (path: string, init: RequestInit = { method: "POST" }) =>
    room.fetch(new Request("https://room/" + path, init));
  const closeOx = async () => {
    const response = await request("close-ox");
    expect(response.status).toBe(200);
    return (await response.json() as { attempts: ClosingAttempts }).attempts;
  };
  return {
    join, disconnect, peers, move, send, control, start, restart, request, closeOx,
    alarm: () => room.alarm(), storage: ctx.storage,
  };
}

beforeEach(() => {
  vi.useFakeTimers({ now: 1_000_000 });
  vi.stubGlobal("WebSocketPair", class { client = {}; server = new Peer(); });
  // Node cannot construct a Workers upgrade response with status 101.
  vi.stubGlobal("Response", class extends Response {
    constructor(body: BodyInit | null, init?: ResponseInit) {
      super(body, init?.status === 101 ? {} : init);
    }
  });
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("강사 진행 OX", () => {
  it.each(maps)("settles offline votes and freezes the current question at class close on $map", async ({ map, O, X, y, outside }) => {
    const { peers, move, send, disconnect, start, control, closeOx, restart, alarm, storage, request } = classroom(100, map);
    const first = await start();
    vi.advanceTimersByTime(first.startsAt - Date.now());
    peers.forEach((p, i) => move(p, i < 30 ? X : i < 35 ? outside : O, y));
    peers.slice(0, 40).forEach(disconnect);
    vi.advanceTimersByTime(OX_DURATION_MS + OX_REVIEW_MS);
    peers.slice(40, 95).forEach(p => send(p, { type: "ox-ack", id: p.latest.result!.receipt!.id }));
    const lastReceipt = peers[99]!.latest.result!.receipt!.id;
    const second = state(await control("start", first.version));
    vi.advanceTimersByTime(second.startsAt - Date.now() + 750);
    peers.slice(40).forEach((p, i) => move(p, i < 50 ? O : X, y));
    peers.slice(40, 65).forEach(disconnect);
    restart();
    const cutoff = Date.now();
    const attempts = await closeOx();
    expect(attempts).toHaveLength(45 + 60);
    expect(new Set(attempts.map(a => a.id)).size).toBe(105);
    const prior = attempts.slice(0, 45);
    expect(prior.map(a => Number(a.profileId))).toEqual([
      ...Array.from({ length: 40 }, (_, i) => i), 95, 96, 97, 98, 99,
    ]);
    expect(prior.at(-1)?.id).toBe(lastReceipt);
    prior.forEach((a, i) => expect(a).toEqual({
      id: expect.any(String), profileId: a.profileId, readyAt: first.endsAt, quizId: first.quizId,
      baseReward: 1500, liveAnswer: "X", livePad: i < 30 ? "X" : i < 35 ? null : "O",
    }));
    attempts.slice(45).forEach((a, i) => expect(a).toEqual({
      id: expect.any(String), profileId: String(i + 40), readyAt: cutoff, quizId: second.quizId,
      baseReward: 1200, liveAnswer: "O", livePad: i < 50 ? "O" : "X",
    }));

    // Neither an in-flight ACK, a movement nor a Worker restart can change
    // what a retry observes before the database commits.
    send(peers[99]!, { type: "ox-ack", id: lastReceipt });
    move(peers[99]!, O, y);
    vi.advanceTimersByTime(OX_DURATION_MS + OX_REVIEW_MS);
    alarm();
    restart();
    expect((await control("start", second.version)).success).toBe(false);
    expect((await control("end", second.version)).success).toBe(false);
    expect(await closeOx()).toEqual(attempts);
    expect(peers[99]!.ended).toBe(0);
    expect(peers[99]!.close).not.toHaveBeenCalled();
    const headers = { "X-Actor": encodeURIComponent(JSON.stringify({ profileId: "99" })) };
    expect((await request("socket", { headers })).status).toBe(409);
    expect((await request("class-ended")).status).toBe(204);
    expect((await request("class-ended")).status).toBe(204);
    peers.slice(65).forEach(p => {
      expect(p.ended).toBe(1);
      expect(p.close).toHaveBeenCalledWith(4003, "class ended");
    });
    expect(storage.deleteAlarm).toHaveBeenCalled();
    for (const key of ["live-ox", "ox-pending", "ox-vote:50", "ox-recovery:0"]) {
      expect(storage.kv.get(key)).toBeUndefined();
    }
    restart();
    expect((await request("socket", { headers })).status).toBe(410);
    expect((await request("renew", { method: "POST", headers })).status).toBe(410);
    expect((await control("prepare", "idle")).success).toBe(false);
    expect(await closeOx()).toEqual([]);
  });

  it("keeps acknowledged current answers for database deduplication and releases a failed close", async () => {
    const { peers, move, send, start, control, closeOx, alarm, storage } = classroom(2);
    const first = await start();
    vi.advanceTimersByTime(first.startsAt - Date.now());
    move(peers[0]!, 1250, 220);
    vi.advanceTimersByTime(OX_DURATION_MS);
    const id = peers[0]!.latest.result!.receipt!.id;
    send(peers[0]!, { type: "ox-ack", id });
    expect(await closeOx()).toMatchObject([
      { id, profileId: "0", readyAt: first.endsAt, livePad: "X" },
      { profileId: "1", readyAt: first.endsAt, livePad: null },
    ]);
    vi.setSystemTime(storage.setAlarm.mock.calls.at(-1)![0]);
    alarm();
    const second = state(await control("start", first.version));
    expect(Date.now()).toBeLessThan(second.startsAt);
    // The second question is still counting down. Only the pending first
    // answer should remain for a class close during the countdown.
    expect(await closeOx()).toMatchObject([{ profileId: "1", quizId: first.quizId }]);
    vi.advanceTimersByTime(5000);
    expect(await closeOx()).toMatchObject([{ profileId: "1", quizId: first.quizId }]);
  });

  it("keeps more than ten unclaimed grades after OX ends without extending the client receipt window", async () => {
    const { start, control, restart, closeOx, join } = classroom(1);
    let round = await start();
    const deadlines = [round.endsAt];
    for (let i = 0; i < 12; i++) {
      vi.advanceTimersByTime(round.endsAt + 320_000 - Date.now());
      // Simulate a connected participant with a failing ledger request.
      join(0);
      round = state(await control("start", round.version));
      deadlines.push(round.endsAt);
    }
    vi.advanceTimersByTime(round.endsAt + OX_REVIEW_MS - Date.now());
    state(await control("end", round.version));
    restart();
    const clientAttempts = join(0).recovery;
    expect(clientAttempts.length).toBeLessThan(deadlines.length);
    const attempts = await closeOx();
    expect(attempts.map(a => a.readyAt)).toEqual(deadlines);
    expect(new Set(attempts.map(a => a.id)).size).toBe(deadlines.length);
  });

  it("rejects class-close commands from sockets, student requests and mistyped private URLs", async () => {
    const { request, peers, send, start, control } = classroom(1);
    const first = await start();
    for (const path of ["class-ended", "close-ox"]) {
      send(peers[0]!, { type: path });
      expect((await request(path, { method: "POST", headers: { "X-Actor": "{}" } })).status).toBe(403);
      expect((await request(path, { method: "GET" })).status).toBe(403);
      expect((await request(path + "?force=true")).status).toBe(404);
    }
    expect(state(await control("status"))).toMatchObject({ phase: "playing", version: first.version });
    expect(peers[0]!.ended).toBe(0);
  });

  it.each(maps)("shares one deadline and counts 100 last positions on $map", async ({ map, y, O, X, outside }) => {
    const { peers, control, move, start, storage } = classroom(100, map);
    const round = await start();
    expect(round.endsAt - round.startsAt).toBe(OX_DURATION_MS);
    expect(storage.setAlarm).toHaveBeenLastCalledWith(round.endsAt + 1000);
    const { connected, participants, answered, ...publicState } = round;
    expect([connected, participants, answered]).toEqual([100, 100, 0]);
    expect(publicState).toMatchObject({ prompt: questions[0]!.prompt, phase: "playing", result: null });
    expect(JSON.stringify(round)).not.toMatch(/"answer"|"explanation"|"questions"|"receipt"/);
    for (const peer of peers) expect(peer.latest).toEqual(publicState);
    vi.advanceTimersByTime(round.startsAt - Date.now());
    peers.forEach(p => move(p, O, y));
    vi.advanceTimersByTime(OX_DURATION_MS - 1);
    peers.slice(30).forEach((p, i) => move(p, i < 65 ? X : outside, y));
    const pending = state(await control("status"));
    expect(pending).toMatchObject({ answered: 95, result: null });
    expect(peers.every(p => p.latest.result === null)).toBe(true);
    vi.advanceTimersByTime(1);
    const result = state(await control("status"));
    expect(result).toMatchObject({
      participants: 100, answered: 95, phase: "result",
      result: { O: 30, X: 65, missed: 5, correct: 65, answer: "X", explanation: questions[0]!.explanation },
    });
    expect(peers.every((p, i) => p.latest.result?.pad === (i < 30 ? "O" : i < 95 ? "X" : null))).toBe(true);
    expect(new Set(peers.map(p => p.latest.result?.receipt?.id)).size).toBe(100);
  });

  it.each(maps)("counts 100 profiles once across waves of simultaneous reconnects on $map", async ({ map, O, X, y, outside }) => {
    const { peers, join, disconnect, move, control, start } = classroom(100, map);
    const { version, quizId, prompt, startsAt, endsAt } = await start();
    const current = peers.slice(); // join() appends new sockets to peers.
    const positions = current.map((_, id) => id % 10 < 3 ? O : id % 10 < 9 ? X : outside);
    vi.advanceTimersByTime(startsAt - Date.now());
    current.forEach((peer, id) => move(peer, positions[id]!, y));

    const reconnect = (first: number, last: number) => {
      for (let id = first; id < last; id++) {
        const old = current[id]!;
        const back = join(id);
        current[id] = back;
        expect(back.latest).toMatchObject({
          version, quizId, prompt, endsAt, resume: { x: positions[id], y },
          phase: Date.now() < endsAt ? "playing" : "result",
        });
        move(old, outside, y); // Delayed traffic from the discarded socket.
      }
    };
    reconnect(0, 20); // Reload with the original sockets still open.
    current.slice(20, 80).forEach(disconnect);
    expect(state(await control("status"))).toMatchObject({ connected: 40, participants: 100, answered: 90 });
    vi.advanceTimersByTime(OX_DURATION_MS - 1);
    reconnect(20, 60);
    for (const id of [0, 10, 20, 30, 40]) {
      positions[id] = X;
      move(current[id]!, X, y);
    }
    vi.advanceTimersByTime(1);
    const totals = { participants: 100, answered: 90, result: { O: 25, X: 65, missed: 10, correct: 65 } };
    expect(state(await control("status"))).toMatchObject({ ...totals, connected: 80 });
    reconnect(60, 80);
    current.slice(60, 80).forEach(peer => move(peer, X, y));
    expect(state(await control("status"))).toMatchObject({ ...totals, connected: 100 });
    current.forEach((peer, id) => {
      const pad = positions[id] === O ? "O" : positions[id] === X ? "X" : null;
      expect(peer.rounds.filter(r => r.phase === "result")).toHaveLength(1);
      expect(peer.latest.result).toMatchObject({ pad, receipt: { livePad: pad, readyAt: endsAt } });
    });
    expect(new Set(current.map(peer => peer.latest.result!.receipt!.id)).size).toBe(100);
  });

  it.each(maps)("recovers prior receipts separately from 100 new votes on $map", async ({ map, O, X, y, outside }) => {
    const { peers, join, disconnect, move, send, control, start, restart } = classroom(100, map);
    const first = await start();
    const participants = peers.slice();
    const offline = participants.slice(0, 40);
    const online = participants.slice(40);
    vi.advanceTimersByTime(first.startsAt - Date.now());
    online.forEach(p => move(p, O, y));
    offline.forEach((p, id) => move(p, id < 20 ? X : id < 35 ? O : outside, y));
    offline.forEach(disconnect);
    vi.advanceTimersByTime(OX_DURATION_MS + OX_REVIEW_MS);
    expect(state(await control("status"))).toMatchObject({
      connected: 60, participants: 100, answered: 95, result: { X: 20, O: 75, missed: 5, correct: 20 },
    });
    const ack = (p: Peer, id: string) => send(p, { type: "ox-ack", id });
    const receipts = new Set<string>();
    online.forEach(p => {
      const receipt = p.latest.result!.receipt!.id;
      receipts.add(receipt);
      ack(p, receipt);
    });
    restart(); // Current-result ACKs must survive until the next question starts.
    const second = state(await control("start", first.version));
    expect(second).toMatchObject({ number: 2, connected: 60, participants: 60, answered: 0 });
    restart();
    vi.advanceTimersByTime(second.startsAt - Date.now() + 3000);
    offline.forEach((_, id) => {
      const p = join(id);
      expect(p.latest).toMatchObject({
        phase: "playing", version: second.version, quizId: questions[1]!.id, prompt: questions[1]!.prompt,
        endsAt: second.endsAt, result: null,
      });
      expect(p.latest.resume).toBeUndefined();
      expect(p.recovery).toMatchObject([{ quizId: first.quizId, classRound: {
        livePad: id < 20 ? "X" : id < 35 ? "O" : null, liveAnswer: "X",
        baseReward: 1500, readyAt: first.endsAt, signature: expect.any(String),
      } }]);
      const receipt = p.recovery[0]!.classRound.id;
      receipts.add(receipt);
      const retry = join(id); // Reload before the ledger confirms the first claim.
      expect(retry.recovery).toEqual(p.recovery);
      ack(retry, receipt);
      ack(retry, receipt); // Duplicate confirmation after a retry.
      move(retry, X, y, first.version);
    });
    expect(receipts.size).toBe(100);
    expect(state(await control("status"))).toMatchObject({ connected: 100, participants: 100, answered: 0 });
    restart();
    const current = participants.map((_, id) => {
      const p = join(id);
      expect(p.recovery).toEqual([]);
      move(p, id < 30 ? O : X, y);
      return p;
    });
    vi.advanceTimersByTime(second.endsAt - Date.now());
    expect(state(await control("status"))).toMatchObject({
      participants: 100, answered: 100, result: { O: 30, X: 70, missed: 0, correct: 30 },
    });
    const newIds = current.map(p => p.latest.result!.receipt!.id);
    expect(new Set(newIds).size).toBe(100);
    expect(newIds.some(id => receipts.has(id))).toBe(false);
  });

  it.each(maps)("recovers only attended rounds after skipping questions or ending OX on $map", async ({ map, O, X, y, outside }) => {
    const { peers, join, disconnect, move, send, start, control, restart } = classroom(100, map);
    const offline = peers.slice(0, 40);
    const online = peers.slice(40);
    const ack = (p: Peer, id: string) => send(p, { type: "ox-ack", id });
    const finish = () => {
      vi.advanceTimersByTime(OX_DURATION_MS + OX_REVIEW_MS);
      online.forEach(p => ack(p, p.latest.result!.receipt!.id));
    };
    const first = await start();
    vi.advanceTimersByTime(first.startsAt - Date.now());
    peers.forEach(p => move(p, X, y));
    finish(); // Lose the first 40 confirmations, but retain the original receipt IDs.
    const firstReceipts = offline.map(p => p.latest.result!.receipt!);
    const second = state(await control("start", first.version));
    vi.advanceTimersByTime(second.startsAt - Date.now());
    online.forEach(p => move(p, X, y));
    offline.forEach((p, id) => move(p, id % 4 < 2 ? O : id % 4 === 2 ? X : outside, y));
    offline.forEach(disconnect);
    restart();
    finish();
    expect(state(await control("status"))).toMatchObject({
      connected: 60, participants: 100, answered: 90, result: { O: 20, X: 70, missed: 10, correct: 20 },
    });

    // The two-question bank rotates. Matching a quiz ID again must not count
    // the disconnected members or replace either of their earlier receipts.
    let previous = second;
    for (const number of [3, 4]) {
      const next = state(await control("start", previous.version));
      expect(next).toMatchObject({ number, participants: 60, connected: 60, answered: 0 });
      vi.advanceTimersByTime(next.startsAt - Date.now());
      online.forEach(p => move(p, O, y));
      finish();
      expect(state(await control("status"))).toMatchObject({
        participants: 60, answered: 60, result: { O: 60, X: 0, missed: 0, correct: number === 3 ? 0 : 60 },
      });
      previous = next;
    }

    const recovered = new Set<string>();
    const returnGroup = (offset: number, phase: "playing" | "idle", version: string) => {
      restart();
      const group = Array.from({ length: 20 }, (_, i) => join(offset + i));
      group.forEach((p, i) => {
        const id = offset + i;
        expect(p.latest).toMatchObject({ phase, version, result: null });
        expect(p.latest.resume).toBeUndefined();
        expect(p.recovery).toMatchObject([
          { quizId: first.quizId, number: 1, classRound: firstReceipts[id] },
          { quizId: second.quizId, number: 2, classRound: {
            readyAt: second.endsAt, livePad: id % 4 < 2 ? "O" : id % 4 === 2 ? "X" : null,
            liveAnswer: "O", baseReward: 1200, signature: expect.any(String),
          } },
        ]);
        p.recovery.forEach(a => recovered.add(a.classRound.id));
        ack(p, firstReceipts[id]!.id);
      });
      restart(); // Reload after just the first of the two confirmations.
      return group.map((p, i) => {
        const retry = join(offset + i);
        expect(retry.recovery).toEqual([p.recovery[1]]);
        for (const attempt of p.recovery) ack(retry, attempt.classRound.id);
        return retry;
      });
    };
    const fifth = state(await control("start", previous.version));
    vi.advanceTimersByTime(fifth.startsAt - Date.now());
    const back = returnGroup(0, "playing", fifth.version);
    expect(state(await control("status"))).toMatchObject({ participants: 80, connected: 80, answered: 0 });
    online.forEach(p => move(p, O, y));
    back.forEach(p => move(p, X, y));
    finish();
    expect(state(await control("status"))).toMatchObject({
      participants: 80, answered: 80, result: { O: 60, X: 20, missed: 0, correct: 20 },
    });
    back.forEach(p => ack(p, p.latest.result!.receipt!.id));
    const ended = state(await control("end", fifth.version));
    returnGroup(20, "idle", ended.version);
    expect(recovered.size).toBe(80);
    restart();
    for (let id = 0; id < 100; id++) expect(join(id).recovery).toEqual([]);
    expect(state(await control("status"))).toMatchObject({ phase: "idle", connected: 100, answered: 0, result: null });
  });

  it("delivers missed rewards before the current result after reconnect", async () => {
    const { peers, join, disconnect, move, start, control, restart } = classroom(2);
    const first = await start();
    vi.advanceTimersByTime(first.startsAt - Date.now());
    const player = peers[1]!;
    move(player, 1250, 220);
    vi.advanceTimersByTime(OX_DURATION_MS + OX_REVIEW_MS);
    const receipt = player.latest.result!.receipt!;
    const second = state(await control("start", first.version));
    vi.advanceTimersByTime(second.startsAt - Date.now());
    const order = [["ox-recovery", second.version], ["live-ox", second.version]];
    const playing = join(1);
    expect.soft(playing.oxPackets).toEqual(order);
    move(playing, 640, 220);
    disconnect(playing);
    vi.advanceTimersByTime(OX_DURATION_MS);
    restart();
    const back = join(1);
    expect(back.oxPackets).toEqual(order);
    expect(back.recovery).toEqual([{ quizId: first.quizId, number: 1, classRound: receipt }]);
    expect(back.latest).toMatchObject({
      phase: "result", quizId: second.quizId, result: { pad: "O", receipt: { livePad: "O", readyAt: second.endsAt } },
    });
  });

  it.each(maps)("ignores stale moves for peer positions only during play on $map", async ({ map, O, X, y }) => {
    const { peers, move, start, control } = classroom(2, map);
    const first = await start();
    vi.advanceTimersByTime(first.endsAt + OX_REVIEW_MS - Date.now());
    const second = state(await control("start", first.version));
    vi.advanceTimersByTime(second.startsAt - Date.now());
    const player = peers[1]!;
    move(player, X, y, second.version);
    move(player, O, y, first.version);
    vi.advanceTimersByTime(120);
    expect.soft(peers[0]!.points).toEqual([["1", X, y]]);
    expect.soft(player.deserializeAttachment()).toMatchObject({ player: { x: X, y } });
    vi.advanceTimersByTime(second.endsAt + OX_REVIEW_MS - Date.now());
    expect(player.latest.result?.pad).toBe("X");
    move(player, O, y, first.version);
    vi.advanceTimersByTime(120);
    expect(peers[0]!.points).toEqual([["1", O, y]]);
    expect(player.latest.result?.pad).toBe("X");
  });

  it.each(maps)("places a returning player at the new OX center on $map", async ({ map, O, y, outside, centerY }) => {
    const { peers, join, disconnect, move, control, start, restart } = classroom(2, map);
    const first = await start();
    vi.advanceTimersByTime(first.startsAt - Date.now());
    move(peers[1]!, O, y);
    disconnect(peers[1]!);
    vi.advanceTimersByTime(OX_DURATION_MS + OX_REVIEW_MS);
    const second = state(await control("start", first.version));
    vi.advanceTimersByTime(second.startsAt - Date.now());
    const back = join(1);
    const expected = { profileId: "1", x: outside, y: centerY };
    expect(back.latest.resume).toBeUndefined();
    expect.soft(peers[0]!.lastJoin).toMatchObject(expected);
    expect.soft(back.deserializeAttachment()).toMatchObject({ player: expected });
    expect.soft(back.welcome).toContainEqual(expect.objectContaining(expected));
    restart();
    expect.soft(join(0).welcome).toContainEqual(expect.objectContaining(expected));
    expect(state(await control("status"))).toMatchObject({ participants: 2, answered: 0 });
  });

  it.each(maps)("shows returning players on their OX pads before the first move on $map", async ({ map, O, X, y }) => {
    const { peers, join, disconnect, move, start } = classroom(3, map);
    const observer = peers[0]!;
    const round = await start();
    vi.advanceTimersByTime(round.startsAt - Date.now());
    move(peers[1]!, O, y);
    move(peers[2]!, X, y);
    const expected = { profileId: "1", x: O, y };
    for (const elapsed of [0, OX_DURATION_MS]) {
      peers.slice(-2).forEach(disconnect);
      vi.advanceTimersByTime(elapsed);
      const first = join(1);
      expect(first.latest.resume).toEqual({ x: O, y });
      expect.soft(observer.lastJoin).toMatchObject(expected);
      expect.soft(first.deserializeAttachment()).toMatchObject({ player: expected });
      const next = join(2);
      expect.soft(next.welcome).toContainEqual(expect.objectContaining(expected));
      expect.soft(observer.lastJoin).toMatchObject({ profileId: "2", x: X, y });
    }
  });

  it.each(maps)("resumes the same question and latest pad after reload and connection loss on $map", async ({ map, O, X, y }) => {
    const { peers, join, disconnect, move, control, start, restart } = classroom(1, map);
    const { version, quizId, prompt, startsAt, endsAt } = await start();
    const playing = { phase: "playing", version, quizId, prompt, startsAt, endsAt, result: null };
    vi.advanceTimersByTime(startsAt - Date.now());
    const first = peers[0]!;
    move(first, O, y);
    const reload = join(0);
    expect(reload.latest).toMatchObject({ ...playing, resume: { x: O, y } });
    move(reload, X, y);
    disconnect(reload);
    expect(state(await control("status"))).toMatchObject({ connected: 0, participants: 1, answered: 1 });
    restart();
    vi.advanceTimersByTime(endsAt - Date.now() - 1);
    const back = join(0);
    expect(back.latest).toMatchObject({ ...playing, resume: { x: X, y } });
    move(first, O, y);
    move(reload, O, y);
    vi.advanceTimersByTime(1);
    expect(back.latest.result).toMatchObject({ pad: "X", receipt: { livePad: "X", readyAt: endsAt } });
    expect(state(await control("status"))).toMatchObject({
      connected: 1, participants: 1, answered: 1, result: { X: 1, O: 0, missed: 0, correct: 1 },
    });
  });

  it.each(maps)("grades offline participants once and keeps prior answers off the next question on $map", async ({ map, O, X, y }) => {
    const { peers, join, disconnect, move, control, start, restart } = classroom(2, map);
    const round = await start();
    vi.advanceTimersByTime(round.startsAt - Date.now());
    move(peers[0]!, X, y);
    move(peers[1]!, O, y);
    disconnect(peers[0]!);
    restart();
    vi.advanceTimersByTime(OX_DURATION_MS);
    expect(state(await control("status"))).toMatchObject({
      connected: 1, participants: 2, answered: 2, result: { X: 1, O: 1, missed: 0, correct: 1 },
    });
    expect(peers[1]!.latest.resume).toBeUndefined(); // No teleport on a normal result broadcast.
    const review = join(0);
    expect(review.latest).toMatchObject({
      phase: "result", quizId: round.quizId, prompt: round.prompt, resume: { x: X, y },
      result: { pad: "X", answer: "X", receipt: { livePad: "X", readyAt: round.endsAt } },
    });
    const receipt = review.latest.result!.receipt!;
    vi.advanceTimersByTime(OX_REVIEW_MS);
    const repeated = join(0);
    expect(repeated.latest.result?.receipt).toEqual(receipt);
    expect(repeated.latest.resume).toBeUndefined();
    disconnect(repeated);
    const next = state(await control("start", round.version));
    restart();
    vi.advanceTimersByTime(next.startsAt - Date.now());
    const back = join(0);
    expect(back.latest).toMatchObject({
      phase: "playing", version: next.version, quizId: questions[1]!.id, prompt: questions[1]!.prompt, result: null,
    });
    expect(back.latest.resume).toBeUndefined();
    expect(back.recovery).toEqual([{ quizId: round.quizId, number: 1, classRound: receipt }]);
    move(back, X, y, round.version);
    expect(state(await control("status"))).toMatchObject({ connected: 2, participants: 2, answered: 0 });
  });

  it("sends one result when the returning socket wakes a room after the deadline", async () => {
    const { peers, join, disconnect, move, start, restart, alarm } = classroom(1);
    const round = await start();
    vi.advanceTimersByTime(round.startsAt - Date.now());
    move(peers[0]!, 640, 220);
    disconnect(peers[0]!);
    vi.setSystemTime(round.endsAt + 1);
    restart();
    const back = join(0);
    alarm();
    expect(back.rounds).toHaveLength(1);
    expect(back.latest).toMatchObject({ phase: "result", version: round.version, result: { pad: "O" } });
  });

  it("rejects socket commands, fabricated answers, early votes, stale moves and a move at the cutoff", async () => {
    const { peers, control, send, move, start, alarm } = classroom(1);
    const student = peers[0]!;
    const round = await start();
    move(student, 640, 220);
    vi.advanceTimersByTime(round.startsAt - Date.now());
    send(student, { type: "teacher-ox", action: "end", version: round.version });
    send(student, { type: "answer", pad: "X", version: round.version });
    send(student, { type: "move", x: 640, y: 220 });
    send(student, { type: "move", x: "640", y: 220, version: round.version });
    move(student, 640, 220, randomUUID());
    move(student, 790, 675); // The other map's O tile is not a campus selection.
    expect(state(await control("status"))).toMatchObject({ phase: "playing", answered: 0 });
    vi.setSystemTime(round.endsAt); // Alarm delivery can lag behind the cutoff.
    move(student, 640, 220);
    alarm();
    move(student, 1250, 220);
    expect(state(await control("status")).result).toMatchObject({ O: 0, X: 0, missed: 1, correct: 0 });
    expect(student.latest.result?.pad).toBeNull();
  });

  it("restores a vote on restart, replaces a tab and admits a new student only before the deadline", async () => {
    const { start, control, peers, join, move, restart, alarm, storage } = classroom(1);
    const round = await start();
    vi.advanceTimersByTime(round.startsAt - Date.now());
    const old = peers[0]!;
    move(old, 640, 220);
    const writes = storage.kv.put.mock.calls.length;
    move(old, 660, 220);
    expect(storage.kv.put).toHaveBeenCalledTimes(writes);
    restart();
    const replacement = join(0);
    expect(old.close).toHaveBeenCalledWith(4001, "replaced");
    expect(replacement.latest).toMatchObject({ version: round.version, resume: { x: 640, y: 220 } });
    move(old, 1250, 220);
    const late = join(1);
    expect(late.latest).toMatchObject({ version: round.version, endsAt: round.endsAt });
    move(late, 1250, 220);
    expect(state(await control("status"))).toMatchObject({ participants: 2, answered: 2 });
    restart();
    vi.setSystemTime(round.endsAt);
    alarm();
    alarm();
    expect(late.rounds.filter(r => r.phase === "result")).toHaveLength(1);
    expect(replacement.latest.result?.pad).toBe("O");
    expect(late.latest.result?.pad).toBe("X");
    expect(join(2).latest.result?.receipt).toBeNull();
    expect(state(await control("status"))).toMatchObject({
      participants: 2, connected: 3, answered: 2, result: { correct: 1, missed: 0 },
    });
  });

  it("serializes competing teacher commands, enforces review time and rotates questions", async () => {
    const { control, peers } = classroom(1);
    const lobby = state(await control("prepare", "idle"));
    const replies = await Promise.all([control("start", lobby.version), control("start", lobby.version)]);
    expect(replies.filter(r => r.success)).toHaveLength(1);
    const round = state(await control("status"));
    expect(peers[0]!.rounds.filter(r => r.phase === "playing")).toHaveLength(1);
    expect((await control("end", round.version)).success).toBe(false);
    vi.advanceTimersByTime(round.endsAt - Date.now() + OX_REVIEW_MS - 1);
    expect((await control("start", round.version)).success).toBe(false);
    vi.advanceTimersByTime(1);
    const next = state(await control("start", round.version));
    expect(next).toMatchObject({ number: 2, answered: 0, quizId: questions[1]!.id });
    vi.advanceTimersByTime(next.endsAt - Date.now() + OX_REVIEW_MS);
    expect((await control("end", round.version)).success).toBe(false);
    expect(state(await control("end", next.version))).toMatchObject({ phase: "idle", number: 0, result: null });
  });

  it("recovers only my unclaimed result after a new question and a Worker restart", async () => {
    const { control, peers, send, move, start, restart, join } = classroom(2);
    const round = await start();
    vi.advanceTimersByTime(round.startsAt - Date.now());
    move(peers[0]!, 650, 220);
    vi.advanceTimersByTime(OX_DURATION_MS + OX_REVIEW_MS);
    const receipt = peers[0]!.latest.result!.receipt!;
    send(peers[1]!, { type: "ox-ack", id: receipt.id });
    send(peers[1]!, { type: "ox-ack", id: peers[1]!.latest.result!.receipt!.id });
    state(await control("start", round.version));
    restart();
    expect(join(1).recovery).toEqual([]);
    const student = join(0);
    expect(student.recovery).toEqual([{ quizId: round.quizId, number: 1, classRound: receipt }]);
    send(student, { type: "ox-ack", id: receipt.id });
    restart();
    expect(join(0).recovery).toEqual([]);
  });

  it("keeps the lobby intact on bad starts and expires abandoned sessions", () => {
    const store = storage();
    const ids: string[] = [];
    const ox = new LiveOx(store, randomUUID(), () => ids, vi.fn(), vi.fn());
    const now = Date.now();
    const { version } = state(ox.control({ action: "prepare", mapTheme: "yeouido", version: "idle" }, now));
    const start = { action: "start", mapTheme: "yeouido", version, questions } as const;
    expect(ox.control(start, now).success).toBe(false);
    ids.push("student");
    expect(ox.control({ ...start, questions: [] }, now).success).toBe(false);
    expect(ox.control({ ...start, mapTheme: "campus" }, now).success).toBe(false);
    expect(state(ox.control({ action: "status" }, now))).toMatchObject({ phase: "lobby", version });
    ox.advance(store.setAlarm.mock.calls[0]![0]);
    expect(ox.student(ids[0]!, now).phase).toBe("idle");
    expect(ox.control(start, now).success).toBe(false);
  });
});
