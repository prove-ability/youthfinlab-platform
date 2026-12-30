import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FinplayRoom } from "../apps/metaverse/worker/room.mjs";

class Peer {
  frames: string[] = [];
  close = vi.fn();
  writes = 0;
  state!: { expires: number; player: { x: number; y: number } };

  send(frame: string) { this.frames.push(frame); }
  serializeAttachment(state: Peer["state"]) {
    this.writes++;
    this.state = structuredClone(state);
  }
  deserializeAttachment() { return structuredClone(this.state); }
}

function classroom(count: number) {
  const peers: Peer[] = [];
  const ctx = { getWebSockets: () => peers, acceptWebSocket: (peer: Peer) => peers.push(peer) };
  const room = new FinplayRoom(ctx);
  const join = (id: number, target = room) => {
    const actor = { profileId: String(id), nickname: "참가자" + id, x: 50, y: 50 };
    target.fetch({ headers: new Headers({ "X-Actor": encodeURIComponent(JSON.stringify(actor)) }) });
    return peers.at(-1)!;
  };
  for (let i = 0; i < count; i++) join(i);
  const ids = peers.map(peer => JSON.parse(peer.frames[0]!).connectionId as string);
  for (const peer of peers) peer.frames.length = 0;
  const move = (peer: Peer, x: number, y: number) =>
    room.webSocketMessage(peer, JSON.stringify({ type: "move", x, y }));
  return { room, peers, ctx, join, move, ids };
}

function renew(room: FinplayRoom, profileId: number, connectionId?: string) {
  const headers = new Headers({ "X-Actor": encodeURIComponent(JSON.stringify({ profileId: String(profileId) })) });
  if (connectionId) headers.set("X-Finplay-Connection", connectionId);
  return room.fetch(new Request("https://room/renew", { method: "POST", headers })).status;
}

describe("FinplayRoom WebSocket batches", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: 1_000_000 });
    vi.stubGlobal("WebSocketPair", class { client = {}; server = new Peer(); });
    // The Workers upgrade response accepts status 101, Node's Response does not.
    vi.stubGlobal("Response", class {
      status: number;
      constructor(_body: unknown, init: ResponseInit) { this.status = init.status ?? 200; }
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("delivers all 100 final positions in one batch and restores them after hibernation", () => {
    const { peers, move, join, ctx } = classroom(100);
    peers.forEach((peer, i) => move(peer, 100 + i, 200));
    vi.advanceTimersByTime(60);
    peers.forEach((peer, i) => move(peer, 300 + i, 400));
    vi.advanceTimersByTime(60);
    const expected = peers.map((_, i) => [String(i), 300 + i, 400]);
    const frame = peers[0]!.frames[0]!;
    expect(JSON.parse(frame)).toEqual({ type: "points", points: expected });
    expect(peers.every(peer => peer.frames.length === 1 && peer.frames[0] === frame)).toBe(true);
    expect(peers.every(peer => peer.writes === 2)).toBe(true); // join and one movement batch
    const visitor = join(100, new FinplayRoom(ctx));
    const welcome = JSON.parse(visitor.frames[0]!);
    expect(welcome.players.slice(0, 100).map((p: { profileId: string; x: number; y: number }) =>
      [p.profileId, p.x, p.y])).toEqual(expected);
  });

  it("keeps a last move straddling a flush, ignores invalid values and clamps the map edges", () => {
    const { peers, move, room } = classroom(2);
    move(peers[0]!, 70, 70);
    vi.advanceTimersByTime(100);
    move(peers[1]!, 80, 80);
    vi.advanceTimersByTime(30);
    move(peers[1]!, -10, 1300);
    room.webSocketMessage(peers[1], '{"type":"move","x":null,"y":99}');
    vi.advanceTimersByTime(120);
    expect(peers[0]!.frames.map(frame => JSON.parse(frame))).toEqual([
      { type: "points", points: [["0", 70, 70], ["1", 80, 80]] },
      { type: "points", points: [["1", 16, 1264]] },
    ]);
  });

  it("drops queued moves when a connection closes or is replaced", () => {
    const { peers, room, join, move } = classroom(3);
    peers.forEach(peer => move(peer, 100, 100));
    room.webSocketClose(peers[1]);
    join(2);
    expect(peers[2]!.close).toHaveBeenCalledWith(4001, "replaced");
    vi.advanceTimersByTime(120);
    expect(JSON.parse(peers[0]!.frames.at(-1)!)).toEqual({ type: "points", points: [["0", 100, 100]] });
  });

  it("broadcasts one simultaneous reply per pupil without dropping a queued move", () => {
    const { room, peers, move } = classroom(100);
    peers.forEach((peer, i) => {
      move(peer, 600 + i, 260);
      room.webSocketMessage(peer, JSON.stringify({ type: "chat", text: "준비 완료 " + i }));
    });
    vi.advanceTimersByTime(120);
    for (const peer of peers) {
      const packets = peer.frames.map(raw => JSON.parse(raw));
      expect(packets).toHaveLength(101);
      expect(packets.at(-1).points).toHaveLength(100);
      const messages = packets.slice(0, 100).map(p => p.message);
      expect(new Set(messages.map(m => m.from)).size).toBe(100);
      expect(new Set(messages.map(m => m.id)).size).toBe(100);
      expect(messages.every((m, i) => m.text === "준비 완료 " + i)).toBe(true);
    }
  });

  it("counts bursts against 25 messages per second while ping and chat stay immediate", () => {
    const { peers, room, move } = classroom(2);
    const sender = peers[0]!;
    for (let i = 0; i < 23; i++) move(sender, i + 50, 100);
    room.webSocketMessage(sender, '{"type":"ping"}');
    room.webSocketMessage(sender, '{"type":"chat","text":"안녕하세요"}');
    expect(sender.frames.map(frame => JSON.parse(frame).type)).toEqual(["pong", "message"]);
    expect(peers[1]!.frames).toEqual([sender.frames[1]]);
    expect(sender.close).not.toHaveBeenCalled();
    move(sender, 999, 999);
    expect(sender.close).toHaveBeenCalledWith(1008, "rate");
  });

  it("renews 100 connections across three cycles without interrupting chat, motion or cooldowns", () => {
    const { room, peers, ids, ctx } = classroom(100);
    expect(new Set(ids).size).toBe(100);
    let active = room;
    for (let round = 0; round < 3; round++) {
      vi.advanceTimersByTime(250_000);
      const talk = '{"type":"chat","text":"같이 가요!"}';
      active.webSocketMessage(peers[0], talk);
      peers.forEach((peer, i) => {
        active.webSocketMessage(peer, JSON.stringify({ type: "move", x: 500 + i, y: 240 + round }));
        expect(renew(active, i, ids[i])).toBe(204);
        expect(peer.state.expires - Date.now()).toBeGreaterThanOrEqual(270_000);
        expect(peer.state.expires - Date.now()).toBeLessThanOrEqual(300_000);
      });
      vi.advanceTimersByTime(120);
      active = new FinplayRoom(ctx);
      active.webSocketMessage(peers[0], talk);
      for (const [i, peer] of peers.entries()) {
        expect(peer.close).not.toHaveBeenCalled();
        expect(peer.state.player).toMatchObject({ x: 500 + i, y: 240 + round });
        expect(peer.frames.map(frame => JSON.parse(frame).type)).toEqual(
          i ? ["message", "points"] : ["message", "points", "error"],
        );
        peer.frames.length = 0;
      }
    }
  });

  it("never revives expired connections or renews a different profile or a replacement tab", () => {
    const { room, peers, join, ids } = classroom(2);
    const expiry = peers[0]!.state.expires;
    vi.advanceTimersByTime(250_000);
    expect(renew(room, 0)).toBe(409);
    expect(renew(room, 0, ids[1])).toBe(409);
    expect(peers[0]!.state.expires).toBe(expiry);
    const replacement = join(0);
    expect(renew(room, 0, ids[0])).toBe(409);
    expect(replacement.close).not.toHaveBeenCalled();
    expect(peers[0]!.close).toHaveBeenCalledWith(4001, "replaced");
    vi.advanceTimersByTime(51_000);
    expect(renew(room, 1, ids[1])).toBe(409);
    expect(peers[1]!.close).toHaveBeenCalledWith(4002, "refresh");
  });

  it("spreads concurrent refreshes without extending the five-minute ceiling", () => {
    let i = 0;
    vi.spyOn(Math, "random").mockImplementation(() => i++ / 100);
    const { room, peers } = classroom(100);
    const ttl = peers.map(peer => peer.state.expires - Date.now());
    expect(Math.min(...ttl)).toBeGreaterThanOrEqual(270_000);
    expect(Math.max(...ttl)).toBeLessThanOrEqual(300_000);
    vi.advanceTimersByTime(285_000);
    room.webSocketMessage(peers[0], '{"type":"ping"}');
    const expired = peers.filter(peer => peer.close.mock.calls.length > 0);
    expect(expired.length).toBeGreaterThan(0);
    expect(expired.length).toBeLessThan(100);
    vi.advanceTimersByTime(15_000);
    room.webSocketMessage(peers[0], '{"type":"ping"}');
    for (const peer of peers) expect(peer.close).toHaveBeenCalledWith(4002, "refresh");
  });
});
