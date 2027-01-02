import type {
  LiveOxRequest, LiveOxQuestion, LiveOxState, LiveOxPad, Point2D, StudentOxState,
  TeacherOxState, TeacherOxResponse,
} from "@repo/utils/metaverse";
import { detectOxPad } from "@repo/utils/metaverse";
import { classOxCenter, financialDistrictPad } from "../lib/yeouido";
import { OX_DURATION_MS, OX_RECOVERY_MS, OX_REVIEW_MS } from "../lib/ox-timer";
import { signOxSelection } from "../lib/ox-receipt";
import type { ClassOxRound } from "../lib/class-ox";

// SQLite-backed room storage. Checkpoint phase changes and crossings between
// pads. Never write every coordinate in a student's movement stream.
interface Storage {
  kv: {
    get<T>(key: string): T | undefined;
    put(key: string, value: unknown): void;
    delete(key: string): void;
  };
  setAlarm(time: number): Promise<void>;
  deleteAlarm(): Promise<void>;
}
interface Choice { id: string; point?: Point2D; pad: LiveOxPad | null; received?: boolean }
interface Attempt { quizId: string; number?: number; classRound: ClassOxRound }
type Grade = Pick<ClassOxRound, "id" | "readyAt" | "livePad" | "liveAnswer" | "baseReward">;
type StoredAttempt = Attempt | { quizId: string; classRound: Grade };
type ClosingAttempt = Grade & { profileId: string; quizId: string };
const grade = ({ id, readyAt, livePad, liveAnswer, baseReward }: Grade): Grade =>
  ({ id, readyAt, livePad, liveAnswer, baseReward });
interface Round {
  version: string;
  phase: LiveOxState["phase"];
  number: number;
  startsAt: number;
  endsAt: number;
  expires: number;
  closingUntil?: number;
  city: boolean;
  question?: LiveOxQuestion;
  used: string[];
  roster: string[];
}
const KEY = "live-ox";
const ENDED = "class-ended";
const CLOSE_LEASE_MS = 60_000;
const voteKey = (id: string) => "ox-vote:" + id;
const recoveryKey = (id: string) => "ox-recovery:" + id;
const PENDING = "ox-pending";
const idle = (version: string): Round => ({
  phase: "idle", version, startsAt: 0, endsAt: 0, number: 0, expires: 0,
  city: false, used: [], roster: [],
});
const IDLE_TIMEOUT = 60 * 60_000;
const ALARM_FALLBACK_MS = 1000;
const error = (message: string): TeacherOxResponse => ({ success: false, message });

export class LiveOx {
  private round: Round;
  private ended: boolean;
  private choices = new Map<string, Choice>();
  private pending: Set<string>;
  private timer?: ReturnType<typeof setTimeout>;
  constructor(
    private storage: Storage,
    private secret: string,
    private peers: () => Iterable<string>,
    private publish: () => void,
    private waitUntil: (task: Promise<void>) => void,
  ) {
    this.ended = storage.kv.get<boolean>(ENDED) === true;
    this.round = storage.kv.get<Round>(KEY) ?? idle("idle");
    this.pending = new Set(storage.kv.get<string[]>(PENDING));
    for (const profile of this.round.roster) {
      const choice = storage.kv.get<Choice>(voteKey(profile));
      if (choice) this.choices.set(profile, choice);
    }
    this.scheduleTimer();
  }

  private scheduleTimer() {
    clearTimeout(this.timer);
    if (this.round.phase !== "playing") return;
    // The foreground timer and persisted alarm share an immutable cutoff.
    this.timer = setTimeout(() => this.advance(Date.now()), Math.max(0, this.round.endsAt - Date.now()));
  }

  private commit(round: Round) {
    this.storage.kv.put(KEY, round);
    this.round = round;
    this.scheduleTimer();
    // Let the foreground callback finish before waking a replacement Worker.
    // The alarm is only a recovery path. Votes still close at endsAt.
    const due = round.closingUntil ?? (round.phase === "playing" ? round.endsAt + ALARM_FALLBACK_MS : round.expires);
    this.waitUntil(due ? this.storage.setAlarm(due) : this.storage.deleteAlarm());
    // Do not trigger a burst of client claims while the admin transaction
    // holds the profiles. A failed transaction releases the room by alarm.
    if (!round.closingUntil) this.publish();
  }

  private stored(id: string): StoredAttempt[] {
    return this.pending.has(id) ? this.storage.kv.get<StoredAttempt[]>(recoveryKey(id)) ?? [] : [];
  }

  recovery(id: string, now: number) {
    return this.stored(id).filter((a): a is Attempt =>
      "signature" in a.classRound && a.classRound.readyAt + OX_RECOVERY_MS > now);
  }

  acknowledge(id: string, receipt: string) {
    if (this.round.closingUntil) return;
    const current = this.choices.get(id);
    if (current?.id === receipt && this.round.phase === "result") {
      if (current.received) return;
      current.received = true;
      this.storage.kv.put(voteKey(id), current);
      return;
    }
    if (!this.pending.has(id)) return;
    const list = this.stored(id);
    const remaining = list.filter(a => a.classRound.id !== receipt);
    if (remaining.length === list.length) return;
    if (remaining.length) this.storage.kv.put(recoveryKey(id), remaining);
    else {
      this.pending.delete(id);
      this.storage.kv.delete(recoveryKey(id));
      this.storage.kv.put(PENDING, [...this.pending]);
    }
  }

  private clearChoices(now: number) {
    // Retain only unacknowledged receipts across questions. Replaying one
    // after a dropped ACK is safe because the ledger keys on the receipt ID.
    for (const [id, choice] of this.choices) {
      if (this.round.phase === "result" && !choice.received && this.round.expires > now) {
        const classRound = this.student(id, now).result!.receipt!;
        // The one-hour limit applies to client redelivery. Keep older
        // unclaimed grades compactly until class close or room expiry.
        const attempts = this.stored(id).map(a => a.classRound.readyAt + OX_RECOVERY_MS > now
          ? a : { quizId: a.quizId, classRound: grade(a.classRound) });
        attempts.push({ quizId: this.round.question!.id, number: this.round.number, classRound });
        this.storage.kv.put(recoveryKey(id), attempts);
        this.pending.add(id);
      }
      this.storage.kv.delete(voteKey(id));
    }
    this.storage.kv.put(PENDING, [...this.pending]);
    this.choices.clear();
  }

  advance(now: number) {
    const r = this.round;
    if (r.closingUntil && now < r.closingUntil) return;
    if (r.expires && now >= r.expires) {
      this.clearChoices(now);
      for (const id of this.pending) this.storage.kv.delete(recoveryKey(id));
      this.pending.clear();
      this.storage.kv.delete(PENDING);
      this.commit(idle(crypto.randomUUID()));
    } else if (r.phase === "playing" && now >= r.endsAt) {
      this.commit({ ...r, phase: "result" });
    } else if (r.closingUntil) {
      this.commit({ ...r, closingUntil: undefined });
    }
  }

  get classEnded() { return this.ended; }

  closing(now: number) {
    if (this.round.closingUntil) this.advance(now);
    return Boolean(this.round.closingUntil);
  }

  // Called only by the private admin binding. Freeze the room before reading
  // any votes, including disconnected players. The original receipt IDs are
  // also the database idempotency keys, even for already acknowledged results.
  closeOx(now: number): ClosingAttempt[] {
    if (this.ended) return [];
    const r = this.round;
    // A retry renews the lease without moving the original grading cutoff.
    const closingUntil = now + CLOSE_LEASE_MS;
    if (r.phase === "playing" && now < r.startsAt) {
      this.clearChoices(now); // A countdown is not an attended question.
      this.commit({ ...idle(crypto.randomUUID()), expires: r.expires, closingUntil });
    } else if (r.phase === "playing") {
      this.commit({ ...r, phase: "result", endsAt: Math.min(now, r.endsAt), closingUntil });
    } else {
      this.commit({ ...r, closingUntil });
    }
    const attempts: ClosingAttempt[] = [];
    for (const profileId of this.pending) {
      for (const { quizId, classRound } of this.stored(profileId)) {
        attempts.push({ profileId, quizId, ...grade(classRound) });
      }
    }
    const { phase, question, endsAt } = this.round;
    if (phase === "result" && question) {
      for (const [profileId, choice] of this.choices) {
        attempts.push({ profileId, quizId: question.id, id: choice.id, readyAt: endsAt,
          livePad: choice.pad, liveAnswer: question.answer, baseReward: question.rewardAmount });
      }
    }
    return attempts.sort((a, b) => a.readyAt - b.readyAt);
  }

  // Only the post-commit notification may discard pending grades. Leave a
  // tombstone so a delayed authenticated socket cannot revive a closed room.
  endClass() {
    if (this.ended) return;
    this.storage.kv.put(ENDED, true);
    for (const id of this.pending) this.storage.kv.delete(recoveryKey(id));
    for (const id of this.choices.keys()) this.storage.kv.delete(voteKey(id));
    this.storage.kv.delete(PENDING);
    this.storage.kv.delete(KEY);
    this.ended = true;
    this.pending.clear();
    this.choices.clear();
    this.round = idle("idle");
    clearTimeout(this.timer);
    this.waitUntil(this.storage.deleteAlarm());
  }

  private enroll(id: string) {
    if (this.choices.has(id)) return;
    const choice = { id: crypto.randomUUID(), pad: null };
    this.choices.set(id, choice);
    this.storage.kv.put(voteKey(id), choice);
  }

  joined(id: string, now: number) {
    this.advance(now);
    if (this.round.phase === "playing" && !this.choices.has(id)) {
      this.enroll(id);
      this.round.roster.push(id);
      this.storage.kv.put(KEY, this.round);
    }
    const state = this.student(id, now);
    // Only a returning socket needs to restore the locked review position.
    // Once movement resumes, an old result must not pull players back.
    if (state.phase === "result" && now < state.endsAt + OX_REVIEW_MS) {
      const point = this.choices.get(id)?.point;
      if (point) state.resume = point;
    }
    return state;
  }

  joinPosition(state: StudentOxState) {
    if (state.resume) return state.resume;
    if (state.phase === "playing" || state.phase === "lobby") return classOxCenter(this.round.city);
  }

  acceptsMove(version: string | undefined) {
    return this.round.phase !== "playing" || version === this.round.version;
  }

  moved(id: string, version: string | undefined, point: Point2D, now: number) {
    const r = this.round;
    if (r.phase !== "playing" || version !== r.version || now < r.startsAt || now >= r.endsAt) return;
    const choice = this.choices.get(id);
    if (!choice) return;
    const pad = r.city ? financialDistrictPad(point) : detectOxPad(point);
    const changed = choice.pad !== pad;
    choice.point = { x: point.x, y: point.y };
    choice.pad = pad;
    if (changed) this.storage.kv.put(voteKey(id), choice);
  }

  private visible(serverNow: number): LiveOxState {
    const { phase, version, number, question, startsAt, endsAt } = this.round;
    return { phase, version, number, startsAt, endsAt, serverNow,
      quizId: question?.id ?? "", prompt: question?.prompt ?? "" };
  }

  student(id: string, now: number): StudentOxState {
    const { phase, question, endsAt } = this.round;
    const choice = this.choices.get(id);
    const state: StudentOxState = { ...this.visible(now), result: null };
    if (phase === "playing" && choice?.point) state.resume = choice.point;
    if (phase === "result" && question) {
      const snapshot = choice && {
        id: choice.id, readyAt: endsAt, livePad: choice.pad, liveAnswer: question.answer,
        baseReward: question.rewardAmount, liveExplanation: question.explanation,
      };
      state.result = {
        answer: question.answer, explanation: question.explanation, pad: choice?.pad ?? null,
        receipt: snapshot ? {
          ...snapshot, signature: signOxSelection(this.secret, id, question.id, snapshot),
        } : null,
      };
    }
    return state;
  }

  private dashboard(now: number): TeacherOxState {
    const { phase, question } = this.round;
    const totals = { O: 0, X: 0 };
    for (const { pad } of this.choices.values()) if (pad) totals[pad]++;
    const answered = totals.O + totals.X;
    const connected = [...this.peers()].length;
    const participants = phase === "lobby" || phase === "idle" ? connected : this.choices.size;
    return {
      ...this.visible(now), connected, participants, answered,
      result: phase === "result" && question ? {
        ...totals, missed: participants - answered, correct: totals[question.answer],
        answer: question.answer, explanation: question.explanation,
      } : null,
    };
  }

  control(request: LiveOxRequest, now: number): TeacherOxResponse {
    if (this.ended) return error("종료된 수업입니다.");
    this.advance(now);
    const r = this.round;
    if (request.action === "status") return { success: true, state: this.dashboard(now) };
    if (r.closingUntil) return error("수업 종료를 처리 중입니다.");
    if (request.version !== r.version) return error("진행 상태가 바뀌었습니다. 다시 확인해 주세요.");
    if (r.phase === "playing") return error("이미 진행 중인 문제가 있습니다.");
    if (r.phase === "result" && now < r.endsAt + OX_REVIEW_MS) return error("정답과 해설을 읽을 시간입니다.");
    const version = crypto.randomUUID();
    if (request.action === "prepare" && r.phase === "idle") {
      this.commit({ ...idle(version), phase: "lobby", expires: now + IDLE_TIMEOUT,
        city: request.mapTheme === "yeouido" });
    } else if (request.action === "end" && r.phase !== "idle") {
      this.clearChoices(now);
      this.commit({ ...idle(version), expires: this.pending.size ? r.expires : 0 });
    } else if (request.action === "start" && (r.phase === "lobby" || r.phase === "result")) {
      const roster = [...new Set(this.peers())];
      if (!roster.length) return error("참여자가 입장하면 시작할 수 있습니다.");
      if (!this.secret || this.secret.length < 32) return error("수업 연결 설정을 확인해 주세요.");
      if ((request.mapTheme === "yeouido") !== r.city) return error("수업 지도가 바뀌었습니다. 다시 모아 주세요.");
      const questions = request.questions ?? [];
      let used = r.used;
      let question = questions.find(q => !used.includes(q.id));
      if (!question) {
        used = [];
        question = questions.find(q => q.id !== r.question?.id) ?? questions[0];
      }
      if (!question) return error("사용 가능한 문제가 없습니다.");
      const startsAt = now + 3000;
      this.clearChoices(now);
      for (const id of roster) this.enroll(id);
      this.commit({
        phase: "playing", version, number: r.number + 1, city: r.city, roster,
        startsAt, endsAt: startsAt + OX_DURATION_MS, expires: startsAt + OX_DURATION_MS + IDLE_TIMEOUT,
        question, used: [...used, question.id],
      });
    } else return error("현재 단계에서 사용할 수 없는 동작입니다.");
    return { success: true, state: this.dashboard(now) };
  }
}
