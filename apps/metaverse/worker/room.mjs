import { chatProblem } from "../lib/class-text.mjs";

// One Durable Object per class. Only authenticated profiles reach this object.
// Socket attachments survive hibernation. Chat is never written to storage.
const EMOTES = new Set(["👍", "🎉", "💡", "💖", "👋"]);
const clamp = (n, edge) => Math.max(16, Math.min(edge - 16, Math.round(n)));
function send(socket, packet) {
  try {
    socket.send(typeof packet === "string" ? packet : JSON.stringify(packet));
  } catch { /* the close handler prunes the roster */ }
}

export class FinplayRoom {
  constructor(ctx) {
    this.ctx = ctx;
    this.clients = new Map(ctx.getWebSockets().map(ws => [ws, ws.deserializeAttachment()]));
    this.pending = new Map();
    this.recent = new Map();
    this.nextExpiry = Infinity;
    for (const member of this.clients.values()) this.nextExpiry = Math.min(this.nextExpiry, member.expires);
  }

  prune(now) {
    if (now < this.nextExpiry) return;
    this.nextExpiry = Infinity;
    const removed = [];
    for (const [socket, state] of this.clients) {
      if (state.expires > now) {
        this.nextExpiry = Math.min(this.nextExpiry, state.expires);
        continue;
      }
      this.clients.delete(socket);
      this.remember(state);
      this.pending.delete(state.player.profileId);
      removed.push(state.player.profileId);
      socket.close(4002, "refresh");
    }
    for (const profileId of removed) this.broadcast({ type: "leave", profileId });
  }

  remember({ player, social, poke, received }) {
    if (Math.max(social ?? 0, poke ?? 0, received ?? 0) > Date.now()) {
      this.recent.set(player.profileId, { social, poke, received });
    }
  }

  broadcast(packet, except) {
    this.prune(Date.now());
    const data = JSON.stringify(packet);
    for (const socket of this.clients.keys()) if (socket !== except) send(socket, data);
  }

  fetch(request) {
    const actor = JSON.parse(decodeURIComponent(request.headers.get("X-Actor")));
    const player = { ...actor, x: clamp(actor.x, 1920), y: clamp(actor.y, 1280), emote: null, emoteAt: null };
    const now = Date.now();
    this.prune(now);
    for (const [id, r] of this.recent)
      if (Math.max(r.social ?? 0, r.poke ?? 0, r.received ?? 0) <= now) this.recent.delete(id);
    const state = { ...this.recent.get(player.profileId), player, expires: now + 300_000 };
    this.nextExpiry = Math.min(this.nextExpiry, state.expires);
    for (const [peer, old] of this.clients) {
      if (old.player.profileId === actor.profileId) {
        this.clients.delete(peer);
        this.pending.delete(actor.profileId);
        Object.assign(state, { social: old.social, poke: old.poke, received: old.received });
        peer.close(4001, "replaced");
      }
    }
    const [client, server] = Object.values(new globalThis.WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(state);
    this.clients.set(server, state);
    send(server, { type: "welcome", players: Array.from(this.clients.values(), s => s.player) });
    this.broadcast({ type: "join", player }, server);
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(socket, raw) {
    const now = Date.now();
    this.prune(now);
    const member = this.clients.get(socket);
    if (!member) return;
    if (typeof raw !== "string" || raw.length > 640) return socket.close(1009, "size");
    if (!member.window || now - member.window >= 1000) {
      member.window = now;
      member.count = 0;
    }
    if (++member.count > 25) return socket.close(1008, "rate");
    let data;
    try { data = JSON.parse(raw); } catch { return; }
    if (!data || typeof data !== "object") return;
    const { player } = member;
    const from = player.profileId;
    if (data.type === "ping") return send(socket, { type: "pong" });
    if (data.type === "move") {
      if (member.move > now || !Number.isFinite(data.x) || !Number.isFinite(data.y)) return;
      member.move = now + 90;
      player.x = clamp(data.x, 1920);
      player.y = clamp(data.y, 1280);
      this.pending.set(from, [from, player.x, player.y]);
      if (!this.flush) this.flush = setTimeout(() => {
        this.flush = null;
        if (this.pending.size) this.broadcast({ type: "points", points: [...this.pending.values()] });
        this.pending.clear();
      }, 120);
    } else if (data.type === "emote") {
      if (member.emote > now || !EMOTES.has(data.emote)) return;
      member.emote = now + 2000;
      player.emote = data.emote;
      player.emoteAt = new Date(now).toISOString();
      this.broadcast({ type: "emote", from, emote: player.emote, emoteAt: player.emoteAt }, socket);
    } else if (data.type === "chat" || data.type === "poke") {
      const error = text => send(socket, { type: "error", text });
      if (member.social > now) return error("잠시 후 다시 보내 주세요.");
      const message = { id: crypto.randomUUID(), from, nickname: player.nickname,
        at: now, kind: data.type, text: "" };
      if (data.type === "chat") {
        if (typeof data.text !== "string") return;
        const text = data.text.normalize("NFKC").replace(/[\p{Cc}\p{Cf}]/gu, " ").replace(/\s+/g, " ").trim();
        const problem = chatProblem(text);
        if (problem) return error(problem);
        message.text = text;
        this.broadcast({ type: "message", message });
      } else {
        if (member.poke > now) return error("콕은 5초에 한 번 보낼 수 있어요.");
        const target = [...this.clients].find(([ws, s]) => ws !== socket && s.player.profileId === data.target);
        if (!target) return error("상대가 자리를 비웠어요.");
        const [peer, other] = target;
        if (other.received > now) return error("방금 콕을 받은 친구예요. 조금 기다려 주세요.");
        other.received = now + 3000;
        peer.serializeAttachment(other);
        member.poke = now + 5000;
        message.target = other.player.profileId;
        send(socket, { type: "message", message });
        send(peer, { type: "message", message });
      }
      member.social = now + 1200;
    } else return;
    socket.serializeAttachment(member);
  }

  webSocketClose(socket) {
    const member = this.clients.get(socket);
    if (!member) return;
    this.clients.delete(socket);
    this.remember(member);
    this.pending.delete(member.player.profileId);
    this.broadcast({ type: "leave", profileId: member.player.profileId });
  }

  webSocketError(socket) {
    this.webSocketClose(socket);
  }
}
