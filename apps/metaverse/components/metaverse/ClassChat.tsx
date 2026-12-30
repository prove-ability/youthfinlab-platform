"use client";

import { memo, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Hand, MessagesSquare, MousePointerClick, SendHorizontal, UsersRound, Volume2, VolumeX, X } from "lucide-react";
import type { ClassmatePresenceDto } from "@repo/utils/metaverse";
import type { ClassMessage } from "@/lib/classroom";
import { chatProblem } from "@/lib/class-text.mjs";
import { AvatarPreview } from "./AvatarPreview";
import styles from "./ClassChat.module.css";

export interface ClassChatProps {
  players: readonly ClassmatePresenceDto[];
  myId: string;
  messages: readonly ClassMessage[];
  connected: boolean;
  onChat: (text: string) => boolean;
  onPoke: (profileId: string) => boolean;
  onMute: (profileId: string) => void;
  muted: ReadonlySet<string>;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  onSelect: (profileId: string) => void;
  selectedId: string | null;
  toast: string | null;
}

const greetings = ["안녕하세요!", "같이 가요!", "고마워요!"];
const clock = new Intl.DateTimeFormat("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false });

// Position updates change the roster several times a second. A chat row
// needs to render again only if its text, author or poke recipient changes.
const MessageRow = memo(function MessageRow({
  message: m, mine, target,
}: { message: ClassMessage; mine: boolean; target?: string }) {
  return (
    <div className={styles.message} data-mine={mine} data-kind={m.kind}>
      <div><bdi>{mine ? "나" : m.nickname}</bdi> <time>{clock.format(m.at)}</time></div>
      <p dir="auto">{m.kind === "chat" ? m.text : (
        <>
          <MousePointerClick size={16} aria-hidden />
          {!mine ? "나를 콕 찔렀어요!" : target ? target + "님을 콕 찔렀어요!" : "콕 찌르기를 보냈어요!"}
        </>
      )}</p>
    </div>
  );
});

export function ClassChat(props: ClassChatProps) {
  const [draft, setDraft] = useState("");
  return props.open ? <ChatDialog {...props} draft={draft} setDraft={setDraft} /> : null;
}

function ChatDialog({
  players, myId, messages, connected, onChat, onPoke, onMute, muted, onOpenChange,
  onSelect, selectedId, toast, draft, setDraft,
}: ClassChatProps & { draft: string; setDraft: (value: string) => void }) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const selectedRow = useRef<HTMLLIElement>(null);
  const [people, setPeople] = useState(Boolean(selectedId));
  const [problem, setProblem] = useState<string | null>(null);
  const classmates = players.filter((p) => p.profileId !== myId);
  const visible = messages.filter((m) => !muted.has(m.from) &&
    (m.kind === "chat" || m.target === myId || m.from === myId));
  const latest = visible.at(-1);

  useEffect(() => {
    const panel = dialog.current!;
    panel.showModal();
    // Mobile browsers often resize only the visual viewport for the keyboard.
    const viewport = window.visualViewport;
    if (!viewport) return;
    const fit = () => {
      panel.style.setProperty("--view-height", viewport.height + "px");
      panel.style.setProperty("--view-top", viewport.offsetTop + "px");
    };
    fit();
    viewport.addEventListener("resize", fit);
    viewport.addEventListener("scroll", fit);
    return () => {
      viewport.removeEventListener("resize", fit);
      viewport.removeEventListener("scroll", fit);
    };
  }, []);

  useEffect(() => {
    if (people) selectedRow.current?.scrollIntoView({ block: "nearest" });
  }, [people, selectedId]);

  useLayoutEffect(() => {
    if (log.current && (follow.current || latest?.from === myId)) {
      log.current.scrollTop = log.current.scrollHeight;
    }
  }, [latest?.id, latest?.from, myId, people]);

  const send = (text: string) => {
    const clean = text.trim();
    const error = chatProblem(clean);
    setProblem(error);
    if (error || !connected || !onChat(clean)) return false;
    follow.current = true;
    return true;
  };

  return (
    <dialog ref={dialog} className={styles.panel} aria-labelledby={id}
      onClose={() => onOpenChange(false)} onKeyDown={(event) => event.stopPropagation()}
      {...{ closedby: "any" }}>
      <header className={styles.header}>
        <h1 id={id}>수업 대화</h1>
        <span role="status" className={styles.status} data-online={connected}>
          {connected ? "연결됨" : "연결 중"}
        </span>
        <form method="dialog">
          <button type="submit" aria-label="수업 대화 닫기"><X size={20} aria-hidden /></button>
        </form>
      </header>
      <div className={styles.tabs} role="tablist" aria-label="수업 대화" onKeyDown={(event) => {
        const key = event.key;
        if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(key)) return;
        event.preventDefault();
        const next = key === "Home" ? false : key === "End" ? true : !people;
        setPeople(next);
        event.currentTarget.querySelectorAll("button")[Number(next)]?.focus();
      }}>
        <button type="button" id={id + "-chat"} role="tab" aria-selected={!people}
          tabIndex={people ? -1 : 0} onClick={() => setPeople(false)}>
          <MessagesSquare size={17} aria-hidden />채팅
        </button>
        <button type="button" id={id + "-people"} role="tab" aria-selected={people}
          tabIndex={people ? 0 : -1} onClick={() => setPeople(true)}>
          <UsersRound size={18} aria-hidden />참여자 <span>{classmates.length + 1}</span>
        </button>
      </div>

      <div role="status" className={styles.toast}>{toast}</div>
      {people ? (
        <section role="tabpanel" aria-labelledby={id + "-people"} className={styles.people} tabIndex={0}>
          {classmates.length > 0 && (
            <p className={styles.note}>나를 포함해 {classmates.length + 1}명이 접속해 있어요.</p>
          )}
          {classmates.length === 0 && (
            <div className={styles.empty}>
              <UsersRound size={29} aria-hidden />
              <strong>아직 나만 접속해 있어요</strong>
              다른 참여자가 들어오면 여기에서 만나요.
            </div>
          )}
          <ul>
            {classmates.map(({ profileId, nickname, avatarColor, equipped }) => {
              const selected = selectedId === profileId;
              const quiet = muted.has(profileId);
              return (
                <li key={profileId} data-selected={selected} ref={selected ? selectedRow : undefined}>
                  <button type="button" className={styles.player} aria-pressed={selected}
                    aria-label={nickname + " 선택"} onClick={() => onSelect(profileId)}>
                    <AvatarPreview closeUp size={40} color={avatarColor} equipped={equipped} />
                    <bdi>{nickname}</bdi>
                  </button>
                  <button type="button" className={styles.poke} disabled={!connected || quiet}
                    aria-label={nickname + " 콕 찌르기"} onClick={() => onPoke(profileId)}>
                    <MousePointerClick size={16} aria-hidden />콕 찌르기
                  </button>
                  <button type="button" className={styles.mute} aria-pressed={quiet}
                    title={quiet ? "숨기기 해제" : "채팅과 콕 숨기기"}
                    aria-label={nickname + " 채팅과 콕 숨기기"} onClick={() => onMute(profileId)}>
                    {quiet ? <VolumeX size={18} aria-hidden /> : <Volume2 size={18} aria-hidden />}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : (
        <section role="tabpanel" aria-labelledby={id + "-chat"} className={styles.chat}>
          <div role="log" aria-label="수업 메시지" className={styles.log} tabIndex={0}
            ref={log} onScroll={({ currentTarget: el }) => {
              follow.current = el.scrollHeight - el.clientHeight - el.scrollTop < 36;
            }}>
            {visible.length === 0 && (
              <div className={styles.empty}>
                <Hand size={29} aria-hidden />
                <strong>먼저 인사를 건네 보세요</strong>
                같은 수업에 참여한 모두가 볼 수 있어요.
              </div>
            )}
            {visible.map((m) => {
              const mine = m.from === myId;
              const target = m.kind === "poke" && mine
                ? classmates.find((p) => p.profileId === m.target)?.nickname : undefined;
              return <MessageRow key={m.id} message={m} mine={mine} target={target} />;
            })}
          </div>
          <div className={styles.composer}>
            <div className={styles.quick}>
              {greetings.map((text) => (
                <button key={text} type="button" disabled={!connected} onClick={() => send(text)}>
                  {text}
                </button>
              ))}
            </div>
            {problem && <p role="alert" id={id + "-problem"} className={styles.problem}>{problem}</p>}
            <form aria-label="수업 메시지 보내기" onSubmit={(event) => {
              event.preventDefault();
              if (send(draft)) setDraft("");
            }}>
              <input type="text" name="message" aria-label="수업 메시지" placeholder="모두에게 메시지 보내기"
                maxLength={100} enterKeyHint="send" autoComplete="off" value={draft}
                aria-invalid={!!problem} aria-describedby={problem ? id + "-problem" : undefined}
                onChange={(event) => { setProblem(null); setDraft(event.target.value); }} />
              <span>{draft.length}/100</span>
              <button type="submit" disabled={!connected || !draft.trim()} aria-label="보내기">
                <SendHorizontal size={20} aria-hidden />
              </button>
            </form>
          </div>
        </section>
      )}
    </dialog>
  );
}
