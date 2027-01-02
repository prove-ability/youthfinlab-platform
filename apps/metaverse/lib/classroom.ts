"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { ClassmatePresenceDto, Point2D, StudentOxState, TownEmote } from "@repo/utils/metaverse";
import type { ClassOxRound } from "./class-ox";

export interface ClassMessage {
  id: string;
  from: string;
  nickname: string;
  text: string;
  at: number;
  kind: "chat" | "poke";
  target?: string;
}

// Keep one full round of 100 replies plus a little context, in memory only.
export function appendClassMessages(previous: ClassMessage[], incoming: ClassMessage[]) {
  return previous.concat(incoming).slice(-120);
}

export type OxAttempt = { quizId: string; number?: number; classRound: ClassOxRound };
type OxRecovery = { type: "ox-recovery"; version: string; attempts: OxAttempt[] };

type Packet =
  | { type: "class-ended" }
  | { type: "live-ox"; state: StudentOxState }
  | OxRecovery
  | { type: "welcome"; connectionId?: string; players: ClassmatePresenceDto[] }
  | { type: "join"; player: ClassmatePresenceDto }
  | { type: "leave"; profileId: string }
  | { type: "points"; points: [string, number, number][] }
  | { type: "emote"; from: string; emote: TownEmote; emoteAt: string }
  | { type: "message"; message: ClassMessage }
  | { type: "error"; text: string }
  | { type: "pong" };

export function useClassroom(
  enabled: boolean, myId: string, look: string, position: RefObject<Point2D>,
) {
  const socket = useRef<WebSocket | null>(null);
  const live = useRef(false);
  const [ox, setOx] = useState<StudentOxState | null>(null);
  const [recovery, setRecovery] = useState<OxRecovery | null>(null);
  const syncMove = useRef<(version?: string) => void>(() => {});
  const [connected, setConnected] = useState(false);
  const [replaced, setReplaced] = useState(false);
  const [ended, setEnded] = useState(false);
  // Reconnecting sockets cannot read a rejected handshake's HTTP status.
  // Use the existing authenticated requests to detect a closed room too.
  const checkAccess = useCallback((response: Response) => {
    if (response.status !== 401 && response.status !== 403) return;
    // An HTML challenge from the edge is not an application response.
    // Reloading on each challenged presence POST would loop indefinitely.
    if (!response.headers.get("content-type")?.includes("text/html")) setEnded(true);
  }, []);
  const [players, setPlayers] = useState<ClassmatePresenceDto[]>([]);
  const [messages, setMessages] = useState<ClassMessage[]>([]);
  const [muted, setMuted] = useState(new Set<string>());
  const [notice, setNotice] = useState<{ text: string } | null>(null);
  const socialAfter = useRef(0);
  useEffect(() => {
    setMessages([]);
    setOx(null);
    setReplaced(false);
    setEnded(false);
    setRecovery(null);
    setMuted(new Set());
  }, [myId, enabled]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!enabled || replaced || ended || !window.WebSocket) return;
    const roster = new Map<string, ClassmatePresenceDto>();
    // A room can receive a full class of joins or replies in one paint.
    // Consume the protocol in order, but publish each React snapshot only once.
    let paint: number | undefined;
    let rosterChanged = false;
    let inbox: ClassMessage[] = [];
    const flush = () => {
      paint = undefined;
      if (rosterChanged) {
        rosterChanged = false;
        setPlayers([...roster.values()]);
      }
      if (inbox.length) {
        const batch = inbox;
        inbox = [];
        setMessages(old => appendClassMessages(old, batch));
      }
    };
    const schedule = () => {
      paint ??= window.requestAnimationFrame(flush);
    };
    let stopped = false;
    let retry = 0;
    let timer: number | undefined;
    let nextPing = 0;
    let lastReply = 0;
    let last = "";
    let seated = false;
    let round: StudentOxState | null = null;
    let renewal: number | undefined;
    let pendingRenewal: AbortController | undefined;
    // Renew before the earliest 270s server expiry. Preserve the live socket
    // and its position while the Worker rechecks the signed class membership.
    const scheduleRenewal = (ws: WebSocket, connectionId: string, retrying = false) => {
      window.clearTimeout(renewal);
      renewal = window.setTimeout(async () => {
        if (stopped || socket.current !== ws) return;
        const controller = new AbortController();
        pendingRenewal = controller;
        const timeout = window.setTimeout(() => controller.abort(), 5000);
        const response = await fetch("/api/classroom/renew", {
          method: "POST", mode: "same-origin", redirect: "error", signal: controller.signal,
          headers: { "X-Finplay-Connection": connectionId },
        }).catch(() => null);
        window.clearTimeout(timeout);
        if (stopped || socket.current !== ws) return;
        pendingRenewal = undefined;
        if (response?.status === 204) scheduleRenewal(ws, connectionId);
        else if (!retrying && (!response || response.status >= 500)) scheduleRenewal(ws, connectionId, true);
        else if (response) checkAccess(response);
        // Otherwise let the normal server expiry and reconnect flow take over.
      }, retrying ? 2500 : 240_000 + Math.random() * 15_000);
    };
    const offline = () => {
      window.clearTimeout(renewal);
      pendingRenewal?.abort();
      pendingRenewal = undefined;
      socket.current = null;
      live.current = false;
      setConnected(false);
    };
    const move = () => {
      const ws = socket.current;
      if (!ws) return;
      const now = Date.now();
      // A mobile handoff can leave a dead socket OPEN without an offline event.
      // During a 20s question, probe quiet rooms early enough to rejoin in time.
      const playing = round?.phase === "playing";
      if (now - lastReply > (playing ? 6000 : 50_000)) {
        offline();
        ws.close(4000);
        connect();
        return;
      }
      if (!live.current || ws.readyState !== WebSocket.OPEN || ws.bufferedAmount > 4096) return;
      if (now >= nextPing && (!playing || now - lastReply >= 2000)) {
        nextPing = now + (playing ? 2000 : 22_000);
        ws.send('{"type":"ping"}');
      }
      if (!seated) return;
      const x = Math.round(position.current.x);
      const y = Math.round(position.current.y);
      const point = x + "," + y;
      if (point === last) return;
      last = point;
      const version = round?.phase === "playing" ? round.version : undefined;
      ws.send(JSON.stringify({ type: "move", x, y, version }));
    };
    // Flush pad crossings immediately. A new round must not inherit a move
    // from the previous question before the canvas resets to the neutral lane.
    syncMove.current = (version) => {
      if (version !== undefined && version === round?.version) seated = true;
      move();
    };
    const connect = () => {
      if (stopped || document.hidden || socket.current) return;
      window.clearTimeout(timer);
      const url = new URL("/api/classroom/socket", location.href);
      url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(url);
      socket.current = ws;
      lastReply = Date.now();
      ws.onmessage = (event) => {
        if (stopped || socket.current !== ws) return;
        const packet: Packet = JSON.parse(event.data);
        lastReply = Date.now();
        switch (packet.type) {
          case "class-ended":
            stopped = true;
            setEnded(true);
            return;
          case "welcome":
            if (!packet.players.some(p => p.profileId === myId)) {
              stopped = true;
              setReplaced(true);
              return ws.close(4001);
            }
            if (packet.connectionId) scheduleRenewal(ws, packet.connectionId);
            setRecovery(null);
            roster.clear();
            for (const p of packet.players) if (p.profileId !== myId) roster.set(p.profileId, p);
            last = "";
            seated = false;
            break;
          case "ox-recovery":
            setRecovery(packet);
            return;
          case "live-ox": {
            const state = packet.state;
            // Translate shared server timestamps once, including on reconnect.
            const offset = lastReply - state.serverNow;
            round = state.phase === "idle" ? null : {
              ...state, serverNow: lastReply, startsAt: state.startsAt + offset, endsAt: state.endsAt + offset,
            };
            last = "";
            // The welcome roster comes before the authoritative OX snapshot.
            // Never report the spawn point while the canvas restores a pad.
            seated = !round || (round.phase === "result" && !round.resume);
            nextPing = lastReply + (round?.phase === "playing" ? 2000 : 22_000);
            retry = 0;
            live.current = true;
            // Keep the idle version to identify receipts returned after the
            // teacher ended OX. Keep the batch until the next connection.
            setOx(round ?? state);
            setConnected(true);
            move();
            return;
          }
          case "join":
            if (packet.player.profileId === myId) return;
            roster.set(packet.player.profileId, packet.player);
            break;
          case "leave":
            roster.delete(packet.profileId);
            break;
          case "points": {
            let changed = false;
            for (const [id, x, y] of packet.points) {
              const peer = roster.get(id);
              if (!peer || (peer.x === x && peer.y === y)) continue;
              roster.set(id, { ...peer, x, y });
              changed = true;
            }
            if (!changed) return;
            break;
          }
          case "emote": {
            const peer = roster.get(packet.from);
            if (!peer) return;
            roster.set(packet.from, { ...peer, emote: packet.emote, emoteAt: packet.emoteAt });
            break;
          }
          case "message":
            inbox.push({ ...packet.message, at: Date.now() });
            schedule();
            return;
          case "error":
            setNotice({ text: packet.text });
            return;
          case "pong": return;
        }
        rosterChanged = true;
        schedule();
      };
      ws.onclose = e => {
        if (stopped || socket.current !== ws) return;
        offline();
        if (e.code === 4001) {
          // Only an explicit return should take the seat back from the new tab.
          stopped = true;
          setReplaced(true);
        } else {
          const playing = round?.phase === "playing";
          const delay = e.code === 4002 ? 150
            : Math.min(playing ? 3000 : 30_000, (playing ? 500 : 1300) * 2 ** retry++);
          timer = window.setTimeout(connect, delay + Math.random() * 600);
        }
      };
    };
    let interval: number | undefined;
    const pause = () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
      const ws = socket.current;
      offline();
      ws?.close(1000);
    };
    const resume = () => {
      if (document.hidden) return pause();
      window.clearInterval(interval);
      connect();
      interval = window.setInterval(move, 180);
    };
    resume();
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("offline", pause);
    window.addEventListener("online", resume);
    window.addEventListener("pagehide", pause);
    window.addEventListener("pageshow", resume);
    return () => {
      stopped = true;
      syncMove.current = () => {};
      if (paint !== undefined) window.cancelAnimationFrame(paint);
      pause();
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("offline", pause);
      window.removeEventListener("online", resume);
      window.removeEventListener("pagehide", pause);
      window.removeEventListener("pageshow", resume);
    };
  }, [enabled, myId, look, position, replaced, ended, checkAccess]);

  const send = useCallback((data: object, social = true) => {
    const ws = socket.current;
    if (!live.current || !ws || ws.readyState !== WebSocket.OPEN) return false;
    if (social && socialAfter.current > Date.now()) {
      setNotice({ text: "잠시 후 다시 보내 주세요." });
      return false;
    }
    if (social) socialAfter.current = Date.now() + 1350;
    ws.send(JSON.stringify(data));
    return true;
  }, []);
  const acknowledge = useCallback((id: string) => send({ type: "ox-ack", id }, false), [send]);
  const visibleMessages = useMemo(
    () => muted.size ? messages.filter(m => !muted.has(m.from)) : messages,
    [messages, muted],
  );
  return {
    live, connected: connected && !ended, replaced, ended, checkAccess, players, muted,
    ox: ended || replaced || ox?.phase === "idle" ? null : ox,
    oxVersion: ox?.version, syncMove, recovery: ended ? null : recovery, acknowledge,
    toast: notice?.text ?? null,
    messages: visibleMessages,
    onChat: (text: string) => send({ type: "chat", text }),
    onPoke: (target: string) => !muted.has(target) && send({ type: "poke", target }),
    onEmote: (emote: TownEmote) => send({ type: "emote", emote }, false),
    onMute: (id: string) => setMuted(old => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    }),
  };
}
