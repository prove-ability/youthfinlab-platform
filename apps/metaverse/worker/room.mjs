import { chatProblem } from "../lib/class-text.mjs";
import { LiveOx } from "./live-ox.ts";

// One Durable Object per class. Only authenticated profiles reach this object.
// Socket attachments survive hibernation. Chat is never written to storage.
const EMOTES = new Set(["👍", "🎉", "💡", "💖", "👋"]);
const clamp = (n, edge) => Math.max(16, Math.min(edge - 16, Math.round(n)));
// Spread reauthorization for classes that join together, never past 5 min.
const expiry = now => now + 300_000 - Math.floor(Math.random() * 30_000);
function send(socket, packet) {
  try {
    socket.send(typeof packet === "string" ? packet : JSON.stringify(packet));
  } catch { /* the close handler prunes the roster */ }
}

export class FinplayRoom {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.clients = new Map(ctx.getWebSockets().map(ws => [ws, ws.deserializeAttachment()]));
    this.pending = new Map();
    this.recent = new Map();
    this.nextExpiry = Infinity;
    for (const member of this.clients.values()) this.nextExpiry = Math.min(this.nextExpiry, member.expires);
    if (ctx.storage) this.ox = new LiveOx(
      ctx.storage, env.SESSION_SECRET,
      () => Array.from(this.clients.values(), s => s.player.profileId),
      () => {
        const now = Date.now();
        this.prune(now);
        for (const [socket, member] of this.clients) {
          send(socket, { type: "live-ox", state: this.ox.student(member.player.profileId, now) });
        }
      },
      task => ctx.waitUntil(task),
    );
  }

  alarm() {
    this.ox.advance(Date.now());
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

  flushMoves() {
    this.flush = null;
    this.prune(Date.now());
    const points = [];
    for (const [id, socket] of this.pending) {
      const member = this.clients.get(socket);
      if (!member) continue;
      // A pending timer prevents hibernation. Save the latest position once
      // per batch even when several movement packets arrive together.
      try { socket.serializeAttachment(member); } catch { continue; }
      points.push([id, member.player.x, member.player.y]);
    }
    this.pending.clear();
    if (points.length) this.broadcast({ type: "points", points });
  }

  fetch(request) {
    // These paths are only used by the authenticated admin binding. The
    // public Worker constructs its own /socket and /renew URLs, never proxies.
    if (request.method === "POST" && !request.headers.has("X-Actor")) {
      if (request.url === "https://room/close-ox") {
        return Response.json({ attempts: this.ox.closeOx(Date.now()) });
      }
      if (request.url === "https://room/class-ended") {
        this.ox.endClass();
        clearTimeout(this.flush);
        this.pending.clear();
        this.recent.clear();
        for (const socket of this.clients.keys()) {
          send(socket, { type: "class-ended" });
          try { socket.close(4003, "class ended"); } catch { /* already disconnected */ }
        }
        this.clients.clear();
        return new Response(null, { status: 204 });
      }
      if (request.url === "https://room/teacher-ox") {
        return request.json().then(command => {
          const now = Date.now();
          this.prune(now);
          return Response.json(this.ox.control(command, now));
        });
      }
      return new Response(null, { status: 404 });
    }
    if (!request.headers.has("X-Actor") ||
      (request.url && !(request.method === "GET" && request.url === "https://room/socket") &&
        !(request.method === "POST" && request.url === "https://room/renew"))) {
      return new Response(null, { status: 403 });
    }
    const now = Date.now();
    if (this.ox?.classEnded) return new Response(null, { status: 410 });
    if (this.ox?.closing(now)) return new Response(null, { status: 409 });
    const actor = JSON.parse(decodeURIComponent(request.headers.get("X-Actor")));
    if (!actor?.profileId) return new Response(null, { status: 403 });
    this.prune(now);
    if (request.method === "POST") {
      // The Worker has just rechecked the signed session and class membership.
      // A delayed renewal must never refresh a replacement tab or rejoin a room.
      const connectionId = request.headers.get("X-Finplay-Connection");
      for (const [socket, member] of this.clients) {
        if (!connectionId || member.connectionId !== connectionId || member.player.profileId !== actor.profileId) continue;
        const renewed = { ...member, expires: expiry(now) };
        socket.serializeAttachment(renewed);
        this.clients.set(socket, renewed);
        this.nextExpiry = Math.min(this.nextExpiry, renewed.expires);
        return new Response(null, { status: 204 });
      }
      return new Response(null, { status: 409 });
    }
    const player = { ...actor, x: clamp(actor.x, 1920), y: clamp(actor.y, 1280), emote: null, emoteAt: null };
    for (const [id, r] of this.recent)
      if (Math.max(r.social ?? 0, r.poke ?? 0, r.received ?? 0) <= now) this.recent.delete(id);
    const expires = expiry(now);
    const connectionId = crypto.randomUUID();
    const state = { ...this.recent.get(player.profileId), player, expires, connectionId };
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
    // joined() can finish an overdue round and broadcast its result. Subscribe
    // the new socket afterwards so it only receives its own resume snapshot.
    const round = this.ox?.joined(player.profileId, now);
    // Use the room's last OX position in the attachment, welcome roster and
    // join broadcast. Peers shouldn't see the spawn point before the first move.
    const seat = round && this.ox.joinPosition(round);
    if (seat) {
      player.x = Math.round(seat.x);
      player.y = Math.round(seat.y);
    }
    server.serializeAttachment(state);
    this.clients.set(server, state);
    send(server, { type: "welcome", connectionId, players: Array.from(this.clients.values(), s => s.player) });
    if (round) {
      // Queue older receipts first so streak bonuses follow question order.
      const attempts = this.ox.recovery(player.profileId, now);
      if (attempts.length) send(server, { type: "ox-recovery", version: round.version, attempts });
      send(server, { type: "live-ox", state: round });
    }
    this.broadcast({ type: "join", player }, server);
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(socket, raw) {
    if (this.ox?.classEnded) return;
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
    if (data.type === "ox-ack" && typeof data.id === "string") {
      this.ox?.acknowledge(from, data.id);
      return;
    }
    if (data.type === "move") {
      if (!Number.isFinite(data.x) || !Number.isFinite(data.y)) return;
      if (this.ox && !this.ox.acceptsMove(data.version)) return;
      player.x = clamp(data.x, 1920);
      player.y = clamp(data.y, 1280);
      this.ox?.moved(from, data.version, player, now);
      // Stationary clients don't resend. Coalesce instead of dropping a last move.
      this.pending.set(from, socket);
      if (!this.flush) this.flush = setTimeout(() => this.flushMoves(), 120);
      return;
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
