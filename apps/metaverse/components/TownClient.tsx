"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUp, Maximize, Menu, MessagesSquare, Minimize, Zap } from "lucide-react";
import { DialogModal } from "@/components/ui/DialogModal";
import { useCampusScreen } from "@/lib/campus-screen";
import { clearEntryDraft } from "@/lib/entry-recovery";
import { CampusPad } from "@/lib/campus-pad";
import { SPRINT_MS, type SprintState } from "@/lib/campus-boost";
import { OxTimer, OX_REVIEW_MS, OX_DURATION_MS } from "@/lib/ox-timer";
import { campusDiscovery, campusZones } from "@/lib/campus";
import { logoutMetaverse } from "@/actions/auth";
import {
  getNextQuiz,
  saveAvatarAndRoom,
  submitQuizAnswer,
  switchFinplayTopics,
  switchGradeTrack,
  useNewspaperHint as requestNewspaperHint,
  type SubmitQuizResult,
  type TownQuiz,
  type TownStateDto,
} from "@/actions/game";
import {
  formatWon,
  NEWSPAPER_ITEM_ID,
  PLAYER_SPAWN,
  SPEED_PAD_MULTIPLIER,
  TOWN_DISCOVERY_SPOTS,
  TOWN_EMOTES,
  VIEWPORT_HEIGHT,
  VIEWPORT_WIDTH,
  type ClassmatePresenceDto,
  type DayAdvanceResult,
  type EquippedCosmetics,
  type FinplayTopic,
  type GradeTrack,
  type Point2D,
  type TownDiscoverySpot,
  type TownEmote,
  type TownZoneId,
} from "@repo/utils/metaverse";
import {
  playSoundEffect,
  readSfxEnabledPreference,
  writeSfxEnabledPreference,
} from "@/lib/sound-fx";
import { Avatar3DSnapshot } from "@/components/metaverse/Avatar3DSnapshot";
import { HudBar } from "@/components/metaverse/HudBar";
import { ClassChat } from "@/components/metaverse/ClassChat";
import { useClassroom } from "@/lib/classroom";
import { TownCanvas } from "@/components/metaverse/TownCanvas";
import { VirtualJoystick } from "@/components/metaverse/VirtualJoystick";
import { AvatarWardrobeModal } from "@/components/modals/AvatarWardrobeModal";
import { QuizCenterModal } from "@/components/modals/QuizCenterModal";
import { BankModal } from "@/components/modals/BankModal";
import { ShopModal } from "@/components/modals/ShopModal";
import { MyRoomModal } from "@/components/modals/MyRoomModal";
import { ReportModal } from "@/components/modals/ReportModal";
import { DayAdvanceModal } from "@/components/modals/DayAdvanceModal";
import { OnboardingTutorialModal } from "@/components/modals/OnboardingTutorialModal";

export function TownClient({ initialState }: { initialState: TownStateDto }) {
  const router = useRouter();
  const { immersive, enter, exit } = useCampusScreen(true);
  useEffect(clearEntryDraft, []);
  const [state, setState] = useState<TownStateDto>(initialState);
  const adult = state.program?.audience === "adult";
  const zones = campusZones(adult);
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);
  const [activeZone, setActiveZone] = useState<TownZoneId | null>(null);
  const [oxPad, setOxPad] = useState<"O" | "X" | null>(null);
  const [pad] = useState(() => new CampusPad());
  const [showTouchPad, setShowTouchPad] = useState(false);
  // 실제 친구 3명 이상(나 포함 4명 이상) 접속 시 타운 NPC 자동 숨김 + 수동 토글 지원
  const [npcMode, setNpcMode] = useState<"auto" | "show" | "hide">("auto");
  const [jumpTrigger, setJumpTrigger] = useState(0);
  const [campusFloor, setCampusFloor] = useState<"2F" | "1F">("1F");
  const [sprint, setSprint] = useState<SprintState>("idle");
  const [wardrobeSaving, setWardrobeSaving] = useState(false);
  const [wardrobeError, setWardrobeError] = useState<string | null>(null);

  // 타운 숨겨진 보물 포인트 탐험 도감 (localStorage 저장)
  const [discoveredSpotIds, setDiscoveredSpotIds] = useState<string[]>([]);
  const [activeDiscovery, setActiveDiscovery] =
    useState<TownDiscoverySpot | null>(null);
  const [tipExpanded, setTipExpanded] = useState(false);

  useEffect(() => {
    const key = `yfl_metaverse_discoveries_v1_${state.profileId}`;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setDiscoveredSpotIds(
            parsed.filter((v): v is string => typeof v === "string"),
          );
        }
      }
    } catch {
      // ignore storage errors
    }
  }, [state.profileId]);

  const handleDiscoverySpot = (spot: TownDiscoverySpot) => {
    setTipExpanded(false);
    setActiveDiscovery(campusDiscovery(spot, adult));
    setDiscoveredSpotIds((prev) => {
      if (prev.includes(spot.id)) return prev;
      const next = [...prev, spot.id];
      playSoundEffect("discovery", sfxEnabled);
      try {
        window.localStorage.setItem(
          `yfl_metaverse_discoveries_v1_${state.profileId}`,
          JSON.stringify(next),
        );
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleTriggerJump = () => {
    if (oxLocked) return;
    if (openModal === "menu") setOpenModal(null);
    setJumpTrigger((n) => n + 1);
    playSoundEffect("jump", sfxEnabled);
  };

  const handleSaveFreeAvatar = async (next: {
    avatarColor: string;
    equipped: EquippedCosmetics;
  }) => {
    setWardrobeSaving(true);
    setWardrobeError(null);
    try {
      const res = await saveAvatarAndRoom({
        avatarColor: next.avatarColor,
        equipped: next.equipped,
      });
      if (!res.success) {
        setWardrobeError(res.error);
        return;
      }
      setState(res.state);
      playSoundEffect("emote_pop", sfxEnabled);
      setOpenModal(null);
      if (!immersive) enter();
    } catch {
      setWardrobeError(
        "스타일을 저장하지 못했어요. 연결을 확인하고 다시 시도해 주세요.",
      );
    } finally {
      setWardrobeSaving(false);
    }
  };

  // 열려 있는 모달
  const [openModal, setOpenModal] = useState<
    | "menu"
    | "quiz_center"
    | "bank"
    | "shop"
    | "my_room"
    | "report"
    | "day_advance"
    | "onboarding"
    | "wardrobe"
    | null
  >(null);
  const [latestDayAdvance, setLatestDayAdvance] =
    useState<DayAdvanceResult | null>(null);

  useEffect(() => {
    if (!immersive && openModal === "menu") setOpenModal(null);
  }, [immersive, openModal]);

  // 효과음(Web Audio SFX) 토글 상태
  const [sfxEnabled, setSfxEnabled] = useState(true);
  useEffect(() => {
    setSfxEnabled(readSfxEnabledPreference());
  }, []);

  const handleToggleSfx = () => {
    setSfxEnabled((prev) => {
      const next = !prev;
      writeSfxEnabledPreference(next);
      if (next) {
        playSoundEffect("emote_pop", true);
      }
      return next;
    });
  };

  // 같은 반 친구 아바타 실시간 동기화 + 이모티콘 리액션
  const [fallbackPlayers, setClassmates] = useState<ClassmatePresenceDto[]>([]);
  const [playerEmote, setPlayerEmote] = useState<TownEmote | null>(null);
  const latestPosRef = useRef<Point2D>({ ...PLAYER_SPAWN });
  const classroomOx = state.classCode !== "OPEN";
  const inClass = classroomOx && state.classStatus === "active";
  const room = useClassroom(inClass, state.profileId, JSON.stringify([state.equipped, state.avatarColor]), latestPosRef);
  const classmates = room.connected ? room.players : fallbackPlayers;
  const [chatOpen, setChatOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [read, setRead] = useState<string>();
  const recent = room.messages.at(-1);
  const unread = !chatOpen && recent && recent.from !== state.profileId && recent.id !== read;
  const openChat = (id: string | null) => {
    setSelectedId(id);
    setChatOpen(true);
  };
  const posDirtyRef = useRef(true);
  const lastPostMsRef = useRef(0);
  const lastEmoteMsRef = useRef(0);
  const emoteClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pushPresence = async (emote?: TownEmote) => {
    const now = Date.now();
    lastPostMsRef.current = now;
    posDirtyRef.current = false;
    try {
      await fetch("/api/presence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          x: Math.round(latestPosRef.current.x),
          y: Math.round(latestPosRef.current.y),
          ...(emote ? { emote } : {}),
        }),
      });
    } catch {
      // 오프라인/일시적 네트워크 지연은 조용히 무시
    }
  };

  useEffect(() => {
    let pending: AbortController | undefined;
    let lastRoster: string | undefined;

    const fetchClassmates = async () => {
      if (document.hidden || pending || room.live.current) return;
      const controller = new AbortController();
      pending = controller;
      const timeout = window.setTimeout(() => controller.abort(), 15_000);
      try {
        const res = await fetch("/api/presence", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          classmates?: ClassmatePresenceDto[];
        };
        if (controller.signal.aborted || !Array.isArray(data.classmates)) return;
        // serverTime만 바뀌었다면 HUD·모달과 아바타를 다시 렌더링할 필요가 없다.
        const roster = JSON.stringify(data.classmates);
        if (lastRoster === roster) return;
        lastRoster = roster;
        setClassmates(data.classmates);
      } catch {
        // 네트워크 일시 오류 무시
      } finally {
        window.clearTimeout(timeout);
        pending = undefined;
      }
    };

    // 최초 입장 시 위치 등록 + 같은 반 친구 목록 조회
    void pushPresence();
    if (!inClass) void fetchClassmates();

    // GET 폴링(6초): WAF POST 제한과 무관하게 친구 아바타/이모티콘 갱신
    const pollTimer = setInterval(() => {
      void fetchClassmates();
    }, 6_000);

    // POST 쓰로틀(10초): 이동한 경우에만 위치 전송, 미이동 시 30초마다 keepalive
    const heartbeatTimer = setInterval(() => {
      if (document.hidden) return;
      const elapsed = Date.now() - lastPostMsRef.current;
      if ((posDirtyRef.current && elapsed >= 10_000) || elapsed >= 30_000) {
        void pushPresence();
      }
    }, 5_000);

    const onVisibility = () => {
      if (!document.hidden) {
        void fetchClassmates();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      pending?.abort();
      clearInterval(pollTimer);
      clearInterval(heartbeatTimer);
      document.removeEventListener("visibilitychange", onVisibility);
      if (emoteClearTimerRef.current) {
        clearTimeout(emoteClearTimerRef.current);
      }
    };
  }, [state.profileId, inClass, room.live]);

  const handlePositionSample = (pos: Point2D) => {
    latestPosRef.current = pos;
    lastPadPosition.current = pos;
    oxTimerRef.current?.onPadChange(Date.now(), pos);
    posDirtyRef.current = true;
  };

  const handleSendEmote = (emote: TownEmote) => {
    if (openModal === "menu") setOpenModal(null);
    const now = Date.now();
    setPlayerEmote(emote);
    playSoundEffect("emote_pop", sfxEnabled);
    if (emoteClearTimerRef.current) {
      clearTimeout(emoteClearTimerRef.current);
    }
    emoteClearTimerRef.current = setTimeout(() => {
      setPlayerEmote(null);
    }, 5_000);

    // 이모티콘 서버 전송 쿨다운(2.5초)으로 연타 트래픽 방지
    if (now - lastEmoteMsRef.current >= 2_500) {
      lastEmoteMsRef.current = now;
      if (!room.onEmote(emote)) void pushPresence(emote);
    }
  };

  // ZEP/Gather 스타일 숫자 단축키 1~5 이모티콘 즉시 발사
  const sendEmoteRef = useRef(handleSendEmote);
  useEffect(() => {
    sendEmoteRef.current = handleSendEmote;
  });

  useEffect(() => {
    const onEmoteHotkey = (e: KeyboardEvent) => {
      if (
        openModal || chatOpen ||
        e.repeat ||
        e.isComposing ||
        e.defaultPrevented ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey
      )
        return;
      const tag =
        e.target instanceof HTMLElement ? e.target.tagName : undefined;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < TOWN_EMOTES.length) {
        const emote = TOWN_EMOTES[idx];
        if (emote) sendEmoteRef.current(emote);
      }
    };
    window.addEventListener("keydown", onEmoteHotkey);
    return () => window.removeEventListener("keydown", onEmoteHotkey);
  }, [openModal, chatOpen]);

  // 최초 입장 학생에게 3단계 미니 튜토리얼 1회 자동 노출
  useEffect(() => {
    const key = `yfl_metaverse_onboarding_v1_${state.profileId}`;
    try {
      const seen = window.localStorage.getItem(key);
      if (
        !seen &&
        state.report.totalQuizAttempts === 0 &&
        state.ledgerEntries.length === 0
      ) {
        setOpenModal("onboarding");
      }
    } catch {
      // storage 접근 불가 환경 무시
    }
    // profileId 최초 마운트 시에만 판정
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.profileId]);

  const dismissOnboarding = () => {
    try {
      window.localStorage.setItem(
        `yfl_metaverse_onboarding_v1_${state.profileId}`,
        "1",
      );
    } catch {
      // ignore
    }
    setOpenModal(null);
  };

  // OX 광장 실시간 온맵 라운드 상태
  const [oxQuiz, setOxQuiz] = useState<TownQuiz | null>(null);
  const [oxCountdown, setOxCountdown] = useState<number>(0);
  const [oxNpcBias, setOxNpcBias] = useState<"O" | "X">("O");
  const [oxHint, setOxHint] = useState<string | null>(null);
  const [oxResult, setOxResult] = useState<SubmitQuizResult | null>(null);
  const [oxBusy, setOxBusy] = useState(false);
  const [oxError, setOxError] = useState<string | null>(null);
  const [quizCollapsed, setQuizCollapsed] = useState(false);
  const [oxReading, setOxReading] = useState(false);
  const classOxActive = classroomOx && (oxBusy || Boolean(oxQuiz && !oxResult));
  const classOxExpired = classOxActive && !!oxQuiz && oxCountdown === 0;
  const oxLocked = oxReading || (classOxExpired && (oxBusy || !oxError));
  const showQuiz = !immersive || !quizCollapsed || oxLocked;

  const ownedItemIds = state.ownedItems.map((i) => i.itemId);
  const newspaperCount =
    state.ownedItems.find((i) => i.itemId === NEWSPAPER_ITEM_ID)?.quantity ?? 0;

  const handleStateUpdated = (
    nextState: TownStateDto,
    dayAdvance?: DayAdvanceResult | null,
  ) => {
    setState(nextState);
    if (dayAdvance) {
      setLatestDayAdvance(dayAdvance);
      setOpenModal("day_advance");
      playSoundEffect("day_advance", sfxEnabled);
    }
  };

  const oxTimerRef = useRef<OxTimer | null>(null);
  const lastPadPosition = useRef<Point2D>({ ...PLAYER_SPAWN });
  const oxPending = useRef(false);
  const autoSubmittedRef = useRef(false);

  const handleOxPadChange = (next: "O" | "X" | null, position: Point2D) => {
    lastPadPosition.current = { ...position };
    oxTimerRef.current?.onPadChange(Date.now(), lastPadPosition.current);
    setOxPad(next);
  };

  const startOxRound = async (excludeId?: string) => {
    if (oxPending.current || oxLocked || (oxQuiz && !oxResult)) return;
    oxPending.current = true;
    autoSubmittedRef.current = false;
    oxTimerRef.current = null;
    setQuizCollapsed(false);
    setOxQuiz(null);
    setOxBusy(true);
    setOxError(null);
    setOxResult(null);
    setOxHint(null);
    try {
      const next = await getNextQuiz("ox", excludeId);
      if (!next || (classroomOx && !next.classRound)) {
        setOxError("출제할 OX 문제가 없습니다.");
        return;
      }
      const now = Date.now();
      const timer = new OxTimer(now, lastPadPosition.current);
      oxTimerRef.current = timer;
      setOxCountdown(timer.remaining(now));
      setOxQuiz(next);
      setOxNpcBias(Math.random() < 0.5 ? "O" : "X");
    } catch {
      setOxError("OX 문제를 불러오지 못했습니다.");
    } finally {
      oxPending.current = false;
      setOxBusy(false);
    }
  };

  const submitOxChoice = async (choice: "O" | "X" | null) => {
    const timer = oxTimerRef.current;
    if (!oxQuiz || !timer || oxPending.current || oxResult) return;
    if (classroomOx && (choice || oxCountdown > 0 || !oxQuiz.classRound)) return;
    if (!classroomOx && !choice) return;
    oxPending.current = true;
    if (oxCountdown === 0) autoSubmittedRef.current = true;
    setQuizCollapsed(false);
    setOxBusy(true);
    setOxError(null);
    try {
      const common = { quizId: oxQuiz.id, usedHint: Boolean(oxHint) };
      const res = await submitQuizAnswer(oxQuiz.classRound
        ? { ...common, classRound: oxQuiz.classRound, position: timer.position }
        : { ...common, answer: choice! });
      if (!res.success) {
        setOxError(res.error);
        return;
      }
      setOxResult(res);
      setOxCountdown(0);
      playSoundEffect(
        res.isCorrect ? "quiz_correct" : "quiz_wrong",
        sfxEnabled,
      );
      if (classroomOx) {
        setState(res.state);
        setOxReading(true);
      } else {
        handleStateUpdated(res.state, res.dayAdvance);
      }
    } catch {
      setOxError("정답 제출 중 오류가 발생했습니다.");
    } finally {
      oxPending.current = false;
      setOxBusy(false);
    }
  };

  const submitOxChoiceRef = useRef(submitOxChoice);
  useEffect(() => {
    submitOxChoiceRef.current = submitOxChoice;
  });

  // Background tabs may miss ticks. Always resume from the original deadline.
  useEffect(() => {
    const timer = oxTimerRef.current;
    if (!oxQuiz || oxResult || !timer) return;
    let timeout: number;
    const tick = () => {
      window.clearTimeout(timeout);
      const now = Date.now();
      const seconds = timer.remaining(now);
      setOxCountdown(seconds);
      if (seconds > 0) {
        timeout = window.setTimeout(tick, timer.deadline - now - (seconds - 1) * 1000);
      }
    };
    tick();
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("pageshow", tick);
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("pageshow", tick);
    };
  }, [oxQuiz, oxResult]);

  useEffect(() => {
    if (
      oxQuiz &&
      !oxResult &&
      oxCountdown === 0 &&
      !oxBusy &&
      (classroomOx || oxPad) &&
      !autoSubmittedRef.current
    ) {
      // A failed request must not submit again every time the busy flag resets.
      autoSubmittedRef.current = true;
      void submitOxChoiceRef.current(classroomOx ? null : oxPad);
    }
  }, [oxQuiz, oxResult, oxCountdown, oxBusy, oxPad, classroomOx]);

  // Give the class time to read the explanation before the day summary opens.
  useEffect(() => {
    if (!oxReading || !oxResult) return;
    let remaining = OX_REVIEW_MS;
    let started: number | undefined;
    let timeout: number;
    const release = () => {
      setOxReading(false);
      if (oxResult.dayAdvance) {
        setLatestDayAdvance(oxResult.dayAdvance);
        setOpenModal("day_advance");
        playSoundEffect("day_advance", sfxEnabled);
      }
    };
    const sync = () => {
      if (document.hidden) {
        window.clearTimeout(timeout);
        if (started !== undefined) remaining -= Date.now() - started;
        started = undefined;
      } else if (started === undefined) {
        started = Date.now();
        timeout = window.setTimeout(release, remaining);
      }
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      window.clearTimeout(timeout);
    };
  }, [oxReading, oxResult, sfxEnabled]);

  const syncNewspaperCount = (remaining: number) => {
    setState((prev) => ({
      ...prev,
      ownedItems:
        remaining > 0
          ? prev.ownedItems.map((item) =>
              item.itemId === NEWSPAPER_ITEM_ID
                ? { ...item, quantity: remaining }
                : item,
            )
          : prev.ownedItems.filter((item) => item.itemId !== NEWSPAPER_ITEM_ID),
    }));
  };

  const handleUseOxHint = async () => {
    if (!oxQuiz || oxPending.current || oxResult || classOxExpired) return;
    oxPending.current = true;
    setOxBusy(true);
    setOxError(null);
    try {
      const res = await requestNewspaperHint(oxQuiz.id);
      if (!res.success) {
        setOxError(res.error);
        return;
      }
      setOxHint(res.hintText);
      syncNewspaperCount(res.remainingNewspapers);
    } catch {
      setOxError("힌트를 불러오지 못했어요. 다시 시도해 주세요.");
    } finally {
      oxPending.current = false;
      setOxBusy(false);
    }
  };

  const handleZoneActivate = (zone: TownZoneId) => {
    if (switching || classOxActive || oxLocked) return;
    if (zone === "ox_plaza") {
      if (openModal === "menu") setOpenModal(null);
      if (!oxQuiz) {
        void startOxRound();
      } else if (!classroomOx && oxPad && !oxResult) {
        void submitOxChoice(oxPad);
      }
      return;
    }
    setOpenModal(zone);
  };

  const endOxRound = () => {
    if (oxPending.current || oxLocked) return;
    oxTimerRef.current = null;
    setOxQuiz(null);
    setOxError(null);
    setOxResult(null);
    setOxHint(null);
  };

  const handleSwitch = async (choice: GradeTrack | FinplayTopic[]) => {
    if (switching || oxBusy || classOxActive || oxLocked || state.programLocked || state.classStatus !== "active") return;
    setSwitchError(null);
    setSwitching(true);
    try {
      const res = Array.isArray(choice)
        ? await switchFinplayTopics(choice)
        : await switchGradeTrack(choice);
      if (!res.success) {
        setSwitchError(res.error);
        return;
      }
      oxTimerRef.current = null;
      setState(res.state);
      setOxQuiz(null);
      setOxError(null);
      setOxResult(null);
      setOxHint(null);
    } catch {
      setSwitchError("주제를 변경하지 못했습니다. 연결을 확인하고 다시 시도해 주세요.");
    } finally {
      setSwitching(false);
    }
  };

  const handleLogout = async () => {
    await logoutMetaverse();
    exit();
    router.push("/");
  };

  const activeZoneDef = zones.find((z) => z.id === activeZone) ?? null;
  const autoHideNpcs = classmates.length >= 3;
  const showNpcs = !classroomOx && (npcMode === "auto" ? !autoHideNpcs : npcMode === "show");

  const handleToggleNpcs = () => {
    setNpcMode((prev) => {
      if (prev === "auto") return autoHideNpcs ? "show" : "hide";
      return prev === "show" ? "hide" : "show";
    });
  };

  const hud = (
    <HudBar
      state={state}
      sfxEnabled={sfxEnabled}
      onToggleSfx={handleToggleSfx}
      onOpenMyRoom={() => {
        setWardrobeError(null);
        setOpenModal("wardrobe");
      }}
      onOpenReport={() => setOpenModal("report")}
      onOpenTutorial={() => setOpenModal("onboarding")}
      onOpenFlashSale={() => {
        setLatestDayAdvance(null);
        setOpenModal("day_advance");
      }}
      onSwitch={handleSwitch}
      switching={switching}
      switchError={switchError}
      quizInProgress={oxBusy || Boolean(oxQuiz && !oxResult)}
      onLogout={handleLogout}
    />
  );

  const reactions = (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white/90 px-3 py-2 shadow-sm">
      <div
        className="flex flex-wrap items-center gap-1.5"
        role="group"
        aria-label="참여자에게 이모티콘 보내기"
      >
        <span className="mr-1 text-xs font-bold text-slate-600">이모티콘</span>
        {TOWN_EMOTES.map((emote) => (
          <button
            key={emote}
            type="button"
            onClick={() => handleSendEmote(emote)}
            aria-label={`이모티콘 ${emote} 보내기`}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border text-base transition-transform active:scale-90 ${
              playerEmote === emote
                ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200"
                : "border-slate-200 bg-white hover:bg-slate-50"
            }`}
          >
            {emote}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={handleTriggerJump}
          title="아바타 점프 (Shift 키)"
          className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
        >
          <span>🦘</span>
          <span>점프</span>
        </button>

        {!classroomOx && <button
          type="button"
          onClick={handleToggleNpcs}
          aria-pressed={showNpcs}
          title={
            npcMode === "auto" && autoHideNpcs
              ? "다른 참여자 3명 이상 접속으로 타운 NPC 자동 숨김 중 (클릭해 켜기)"
              : "타운 NPC(봇) 표시 켜기/끄기"
          }
          className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
            showNpcs
              ? "border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100"
              : "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
          }`}
        >
          <span>🤖</span>
          <span>
            {showNpcs
              ? "NPC 표시 중"
              : npcMode === "auto" && autoHideNpcs
                ? "NPC 자동숨김"
                : "NPC 숨김"}
          </span>
        </button>}

        <button
          type="button"
          onClick={() => {
            setOpenModal(null);
            setShowTouchPad((prev) => !prev);
          }}
          aria-pressed={showTouchPad}
          className={`hidden items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold sm:inline-flex [@media(pointer:coarse)]:hidden ${
            showTouchPad
              ? "border-emerald-500 bg-emerald-50 text-emerald-800"
              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          }`}
        >
          🕹️ 터치패드 {showTouchPad ? "숨기기" : "열기"}
        </button>
      </div>
    </div>
  );

  const shortcuts = (
    <section className="rounded-2xl border border-slate-200/80 bg-white/90 p-3 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {zones.map((z) => (
            <button
              key={z.id}
              type="button"
              onClick={() => handleZoneActivate(z.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                activeZone === z.id
                  ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <span>{z.emoji}</span>
              <span>{z.label}</span>
            </button>
          ))}
        </div>
        <p className="text-[11px] text-slate-500">
          방향키·WASD·방향 패드로 걷거나 지도를 눌러 이동하세요.
          <strong className="block text-sky-800">
            파란 화살표 발판을 지나면 {SPRINT_MS / 1000}초 동안 자동으로 달립니다.
          </strong>
          Shift 점프 · 1~5 이모티콘 · Space 입장
        </p>
      </div>
    </section>
  );

  return (
    <div
      data-touch-pad={showTouchPad}
      data-sprinting={sprint !== "idle" || undefined}
      className={
        immersive
          ? "fp-immersive"
          : "mx-auto flex min-h-dvh max-w-5xl flex-col gap-3 px-3 py-3 sm:px-4"
      }
    >
      {!immersive && <div className="contents" inert={classOxActive || oxLocked}>{hud}</div>}

      <div className={immersive ? "fp-events" : "contents"}
        data-class-quiz={classroomOx && oxQuiz ? "active" : undefined}>
        {!oxQuiz && oxBusy && (
          <p
            role="status"
            className="rounded-xl bg-white p-3 text-sm font-semibold"
          >
            OX 문제를 불러오는 중이에요.
          </p>
        )}
        {!oxQuiz && oxError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 rounded-xl bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-800"
          >
            {oxError}
            <button
              type="button"
              className="p-2"
              onClick={() => setOxError(null)}
            >
              닫기
            </button>
          </div>
        )}
        {state.classStatus !== "active" && (
          <div className="rounded-xl bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900 ring-1 ring-amber-200">
            ℹ️ 현재 세션이 종료(또는 준비 중) 상태입니다. 금융 리포트와 거래
            내역서는 자유롭게 확인할 수 있어요.
          </div>
        )}

        {/* 실시간 온맵 OX 퀴즈 배너 */}
        {immersive && oxQuiz && !oxLocked && (
          <button
            type="button"
            aria-expanded={showQuiz}
            aria-controls="campus-ox"
            onClick={() => setQuizCollapsed((prev) => !prev)}
            className="mx-auto min-h-10 rounded-full bg-slate-900/95 px-4 text-sm font-bold text-white"
          >
            {showQuiz ? "OX 문제 접기" : "OX 문제 펼치기"}
            {!showQuiz && !oxResult && ` · ${oxCountdown}초`}
            {!showQuiz && classOxActive && ` · ${oxPad ? oxPad + " 발판" : "발판 밖"}`}
          </button>
        )}
        {classroomOx && oxQuiz && (
          <section
            id="campus-ox"
            hidden={!showQuiz}
            className="fp-round text-sm text-slate-900"
          >
            {oxResult ? (
              <>
                <div role="status" aria-atomic="true">
                  <h2 className="fp-answer text-base font-extrabold">
                    <span className="fp-answer-symbol" aria-hidden="true" data-answer={oxResult.correctAnswerDisplay}>{oxResult.correctAnswerDisplay}</span>
                    시간 종료 · 정답은 {oxResult.correctAnswerDisplay}입니다
                  </h2>
                  <p className="mt-1 break-keep leading-relaxed">{oxResult.explanation}</p>
                  <p className="mt-2 text-xs font-bold">
                    {oxResult.classPad
                      ? `내 위치 ${oxResult.classPad} · ${oxResult.isCorrect ? "정답" : "오답"}`
                      : "발판 밖 · 미선택"}
                    {" · "}보상 {formatWon(oxResult.rewardEarned)}
                  </p>
                </div>
                {oxReading && (
                  <p className="mt-2 text-xs font-semibold text-emerald-800">
                    해설을 읽는 동안 잠시 이동을 멈춥니다.
                  </p>
                )}
                <p className="mt-2 border-t border-slate-200 pt-2 text-xs text-slate-600">{oxQuiz.prompt}</p>
              </>
            ) : (
              <>
                <div className="fp-time-track" data-ending={oxCountdown <= 5} aria-hidden="true">
                  <div style={{ transform: `scaleX(${oxCountdown * 1000 / OX_DURATION_MS})` }} />
                </div>
                <div className="flex flex-wrap items-center gap-2 font-bold">
                  <span className="fp-clock" data-ending={oxCountdown <= 5}>
                    {classOxExpired ? "시간 종료" : `남은 시간 ${oxCountdown}초`}
                  </span>
                  {!classOxExpired && <span role="status" className="fp-standing" data-answer={oxPad}>{oxPad ? `현재 위치 · ${oxPad} 발판` : "발판 밖"}</span>}
                </div>
                <h2 className="mt-2 break-keep font-extrabold sm:text-base">{oxQuiz.prompt}</h2>
                <p className="mt-1 text-xs font-medium text-slate-700">
                  {classOxExpired
                    ? (oxError && !oxBusy ? "종료 시점의 위치로 다시 채점할 수 있어요." : "종료 시점의 위치를 확인하고 있어요.")
                    : "왼쪽 O 또는 오른쪽 X로 이동하세요. 0초에 선 칸이 답입니다."}
                </p>
                {!classOxExpired && oxHint && (
                  <p className="mt-2 rounded-lg bg-teal-50 p-2 text-teal-900">힌트 · {oxHint}</p>
                )}
                {oxError && <p role="alert" className="mt-1 text-sm text-rose-800">{oxError}</p>}
              </>
            )}
            {!oxLocked && (
              <div className="mt-2 flex flex-wrap justify-between gap-2">
                <button type="button" disabled={oxBusy} onClick={endOxRound}
                  className="min-h-11 rounded-lg border px-3 text-xs font-bold text-slate-700">
                  OX 광장 종료
                </button>
                {oxResult ? (
                  <button type="button" onClick={() => startOxRound(oxQuiz.id)}
                    className="min-h-11 rounded-lg bg-emerald-800 px-4 font-bold text-white">
                    다음 OX 문제 →
                  </button>
                ) : classOxExpired ? (
                  <button type="button" disabled={oxBusy} onClick={() => submitOxChoice(null)}
                    className="min-h-11 rounded-lg bg-emerald-800 px-4 font-bold text-white">
                    채점 다시 시도
                  </button>
                ) : newspaperCount > 0 && !oxHint && (
                  <button type="button" disabled={oxBusy} onClick={handleUseOxHint}
                    className="min-h-11 rounded-lg border border-teal-300 bg-teal-50 px-3 text-xs font-bold text-teal-800">
                    📰 힌트 ({newspaperCount})
                  </button>
                )}
              </div>
            )}
          </section>
        )}
        {!classroomOx && oxQuiz && (
          <section
            id="campus-ox"
            hidden={!showQuiz}
            className="rounded-2xl border-2 border-blue-400 bg-white p-3 shadow-md sm:p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-blue-600 px-2.5 py-0.5 font-bold text-white max-sm:sr-only">
                  ⭕ OX 광장 진행중 ❌
                </span>
                <span className="font-bold text-emerald-700">
                  보상 {formatWon(oxQuiz.rewardAmount)}
                </span>
                {!oxResult && (
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-bold text-amber-800">
                    ⏱ {oxCountdown}초
                  </span>
                )}
              </div>
              <button
                type="button"
                disabled={oxBusy}
                onClick={endOxRound}
                className="rounded-lg border px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                OX 광장 종료
              </button>
            </div>

            <p className="mt-2 text-sm font-extrabold text-slate-900 sm:text-base">
              Q. {oxQuiz.prompt}
            </p>

            {oxHint && (
              <p className="mt-2 rounded-xl bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-900">
                📰 경제신문 힌트: {oxHint}
              </p>
            )}
            {oxError && (
              <p className="mt-2 text-xs font-semibold text-rose-600">
                {oxError}
              </p>
            )}

            {!oxResult ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-600">
                  {oxCountdown === 0 && !oxPad ? (
                    <strong className="text-rose-600">
                      ⏰ 시간 종료! O 발판 또는 X 발판으로 이동하거나 버튼으로
                      답을 확정해 주세요.
                    </strong>
                  ) : (
                    <>
                      <strong>O·X 발판</strong>을 밟거나 버튼으로 답을 골라요.
                    </>
                  )}{" "}
                  {oxPad && (
                    <span className="ml-1 rounded bg-blue-100 px-2 py-0.5 font-bold text-blue-800">
                      현재 위치: {oxPad} 발판
                    </span>
                  )}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={oxBusy || Boolean(oxHint) || newspaperCount < 1}
                    onClick={handleUseOxHint}
                    className="rounded-xl border border-teal-300 bg-teal-50 px-2 py-1.5 text-xs font-bold text-teal-800 disabled:opacity-45"
                  >
                    📰 힌트 ({newspaperCount})
                  </button>
                  <button
                    type="button"
                    disabled={oxBusy}
                    onClick={() => submitOxChoice("O")}
                    className={`rounded-xl px-3 py-1.5 text-sm font-extrabold text-white sm:px-4 ${
                      oxPad === "O"
                        ? "bg-blue-700 ring-2 ring-blue-300"
                        : "bg-blue-600 hover:bg-blue-700"
                    }`}
                  >
                    O 확정
                  </button>
                  <button
                    type="button"
                    disabled={oxBusy}
                    onClick={() => submitOxChoice("X")}
                    className={`rounded-xl px-3 py-1.5 text-sm font-extrabold text-white sm:px-4 ${
                      oxPad === "X"
                        ? "bg-rose-700 ring-2 ring-rose-300"
                        : "bg-rose-600 hover:bg-rose-700"
                    }`}
                  >
                    X 확정
                  </button>
                </div>
              </div>
            ) : (
              <div
                className={`mt-3 rounded-xl p-3 text-sm ${
                  oxResult.isCorrect
                    ? "bg-emerald-50 text-emerald-950"
                    : "bg-rose-50 text-rose-950"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong>
                    {oxResult.isCorrect
                      ? `🎉 정답! (+${formatWon(oxResult.rewardEarned)})`
                      : `💡 오답! 정답은 ${oxResult.correctAnswerDisplay}입니다.`}
                  </strong>
                  <button
                    type="button"
                    onClick={() => startOxRound(oxQuiz.id)}
                    className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                  >
                    다음 OX 문제 →
                  </button>
                </div>
                <p className="mt-1 text-xs leading-relaxed opacity-90">
                  {oxResult.explanation}
                </p>
              </div>
            )}
          </section>
        )}

        {/* 숨겨진 금융 보물 포인트 발견 토스트 */}
        {activeDiscovery && (
          <section
            role="status"
            data-expanded={tipExpanded}
            className="fp-discovery flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-amber-300 bg-gradient-to-r from-amber-50 via-yellow-50 to-emerald-50 px-4 py-3 shadow-md"
          >
            <button
              type="button"
              className="fp-tip-open hidden min-h-11 w-full items-center justify-center gap-1 text-xs font-bold text-amber-950"
              onClick={() => setTipExpanded(true)}
            >
              {activeDiscovery.emoji} 보물 발견 · 팁 보기
            </button>
            <div className="flex min-w-0 flex-1 basis-72 items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-2xl shadow-sm ring-1 ring-amber-200">
                {activeDiscovery.emoji}
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-extrabold text-white">
                    ✨ 보물 꿀팁 발견 ({discoveredSpotIds.length}/
                    {TOWN_DISCOVERY_SPOTS.length})
                  </span>
                  <span className="text-xs font-semibold text-amber-900">
                    {activeDiscovery.district}
                  </span>
                </div>
                <p className="mt-0.5 text-sm font-extrabold text-slate-900">
                  {activeDiscovery.title}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-700">
                  {activeDiscovery.tip}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveDiscovery(null)}
              className="min-h-11 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
            >
              확인했어요
            </button>
          </section>
        )}
      </div>

      {/* Keep the game mounted across screen changes to retain the player and camera. */}
      <div
        className="fp-stage relative mx-auto w-full"
        style={
          immersive
            ? undefined
            : { maxWidth: `${(66 * VIEWPORT_WIDTH) / VIEWPORT_HEIGHT}dvh` }
        }
      >
        <TownCanvas
          immersive={immersive}
          adult={adult}
          nickname={state.nickname}
          avatarColor={state.avatarColor}
          equipped={state.equipped}
          ownedItemIds={ownedItemIds}
          classmates={classmates}
          myId={inClass ? state.profileId : undefined}
          messages={inClass && !classOxActive && !oxLocked ? room.messages : undefined}
          muted={room.muted}
          onClassmate={inClass && !classOxActive && !oxLocked ? openChat : undefined}
          showNpcs={showNpcs}
          discoveredSpotIds={discoveredSpotIds}
          playerEmote={playerEmote}
          jumpTrigger={jumpTrigger}
          pad={pad}
          oxRoundActive={Boolean(oxQuiz && !oxResult)}
          deadline={classOxActive && !oxError ? oxTimerRef.current?.deadline : undefined}
          oxNpcBias={oxNpcBias}
          disabledInput={openModal !== null || oxLocked || chatOpen}
          onActiveZoneChange={setActiveZone}
          onOxPadChange={handleOxPadChange}
          onFloorChange={setCampusFloor}
          onZoneActivate={handleZoneActivate}
          onDiscoverySpot={handleDiscoverySpot}
          onSpeedBoost={(next) => {
            setSprint(next);
            if (next === "ready") playSoundEffect("speed_boost", sfxEnabled);
          }}
          onJump={() => playSoundEffect("jump", sfxEnabled)}
          onPositionSample={handlePositionSample}
        />

        <div className="fp-screen">
          {immersive && (
            <button
              type="button"
              aria-haspopup="dialog"
              disabled={classOxActive || oxLocked}
              onClick={() => setOpenModal("menu")}
            >
              <Menu size={19} aria-hidden="true" /> 메뉴
            </button>
          )}
          <button
            type="button"
            onClick={immersive ? exit : enter}
            title={immersive ? "전체 화면 종료 (Esc)" : "전체 화면 열기"}
            aria-label={immersive ? "전체 화면 종료" : "전체 화면 열기"}
          >
            {immersive ? <Minimize size={19} /> : <Maximize size={19} />}
          </button>
          {inClass && !classOxActive && !oxLocked && (
            <button
              type="button"
              className="fp-chat"
              aria-haspopup="dialog"
              aria-label={`수업 대화 열기, ${classmates.length + 1}명${unread ? ", 새 메시지" : ""}`}
              data-unread={unread || undefined}
              onClick={() => openChat(null)}
            >
              <MessagesSquare size={18} aria-hidden="true" />
              대화 <span>{classmates.length + 1}</span>
            </button>
          )}
          {immersive && (
            <div className="fp-wallet">
              <span>Day {state.virtualDay}</span>
              현금 {formatWon(state.cash)}
            </div>
          )}
        </div>
        {immersive && (
          <button
            type="button"
            className="fp-jump"
            disabled={oxLocked}
            onClick={handleTriggerJump}
            title="점프 (Shift)"
          >
            <ArrowUp size={19} aria-hidden="true" /> 점프
          </button>
        )}

        {/* Keep sprint status in the same CSS coordinate space as the other badges. */}
        <div className="fp-badges pointer-events-none absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-1 rounded-full bg-[#1C8254]/95 px-2.5 py-1 text-[11px] font-extrabold text-white shadow backdrop-blur">
            <span>{campusFloor}</span>
            <span className="font-semibold text-emerald-100">
              {campusFloor === "2F" ? (adult ? "아레나 · 금융 센터" : "체육관 · 교실동") : "운동장 · 캠퍼스"}
            </span>
          </div>
          <div className="flex items-center gap-1.5 rounded-full bg-slate-900/85 px-3 py-1 text-[11px] font-bold text-white shadow backdrop-blur">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span>{adult ? "참여자" : "우리 반"} {classmates.length + 1}명{!adult && " 참여 중"}</span>
          </div>
          <div
            className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold shadow backdrop-blur ${
              discoveredSpotIds.length >= TOWN_DISCOVERY_SPOTS.length
                ? "bg-amber-500/95 text-white"
                : "bg-slate-900/80 text-amber-200"
            }`}
          >
            <span>
              {discoveredSpotIds.length >= TOWN_DISCOVERY_SPOTS.length
                ? "🏆 캠퍼스 탐험가!"
                : "✨ 보물"}
            </span>
            <span>
              {discoveredSpotIds.length}/{TOWN_DISCOVERY_SPOTS.length}
            </span>
          </div>
          <span className="fp-sprint" role="status" aria-atomic="true" data-state={sprint}>
            {sprint === "idle" ? <span className="sr-only">걷기</span> : (
              <>
                <Zap aria-hidden="true" size={13} fill="currentColor" />
                {sprint === "ready" ? "달리기 준비" : `달리기 ${SPEED_PAD_MULTIPLIER}배`}
                {sprint === "running" && (
                  <span aria-hidden="true" className="fp-sprint-meter" style={{ animationDuration: `${SPRINT_MS}ms` }} />
                )}
              </>
            )}
          </span>
        </div>

        {/* ZEP 스타일 좌측 하단 무료 아바타 꾸미기 버튼 */}
        <button
          type="button"
          onClick={() => {
            setWardrobeError(null);
            setOpenModal("wardrobe");
          }}
          aria-label="무료 아바타 스타일 꾸미기 열기"
          disabled={classOxActive || oxLocked}
          className="fp-closet group absolute bottom-3 left-3 z-10 flex items-center gap-2 rounded-2xl border border-[#E5E7EB] bg-white/95 py-1.5 pr-3.5 pl-1.5 text-left text-[#1A1D23] shadow-lg backdrop-blur-md transition-all hover:border-[#1C8254] hover:bg-[#F3FBF7]"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F3F5F4] ring-1 ring-[#E5E7EB]">
            <Avatar3DSnapshot
              color={state.avatarColor}
              equipped={state.equipped}
              size={38}
            />
          </span>
          <span className="leading-tight">
            <span className="flex items-center gap-1 text-xs font-extrabold text-[#1A1D23]">
              3D 캐릭터 꾸미기
              <span className="rounded bg-[#F3FBF7] px-1.5 py-0.5 text-[9px] font-bold text-[#156A45]">
                무료
              </span>
            </span>
            <span className="block text-[10px] text-[#6B7280]">
              캐릭터 · 액세서리 · 펫 변경
            </span>
          </span>
        </button>

        {/* 구역 진입 시 하단 플로팅 액션 버튼 */}
        {activeZoneDef && !classOxActive && !oxLocked && !(activeZoneDef.id === "ox_plaza" && oxQuiz) && (
          <div className="fp-zone pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-3">
            <button
              type="button"
              onClick={() => handleZoneActivate(activeZoneDef.id)}
              className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-slate-900/95 px-5 py-2.5 text-sm font-extrabold text-white shadow-xl ring-2 ring-white/40 transition-transform hover:scale-105"
            >
              <span>{activeZoneDef.emoji}</span>
              <span>
                {activeZoneDef.label}{" "}
                {activeZoneDef.id === "ox_plaza" ? "퀴즈 시작" : "들어가기"}
              </span>
              <span className="hidden rounded bg-white/20 px-1.5 py-0.5 text-[11px] sm:inline">
                Space
              </span>
            </button>
          </div>
        )}
      </div>

      {/* 이모티콘 리액션 바 & 태블릿 터치패드 토글 */}
      {!immersive && reactions}

      {/* 모바일/태블릿 가상 조이스틱 */}
      <div className={immersive ? "fp-pad" : "contents"} inert={oxLocked}>
        <VirtualJoystick
          forceVisible={showTouchPad}
          pad={pad}
          disabled={openModal !== null || oxLocked || chatOpen}
          immersive={immersive}
          onAction={() => {
            if (activeZone) handleZoneActivate(activeZone);
          }}
          actionLabel={activeZoneDef && !classOxActive && !oxLocked ? `${activeZoneDef.emoji} 들어가기` : null}
        />
      </div>

      {/* 5대 구역 바로가기 바 + 조작 안내 */}
      {!immersive && shortcuts}

      {inClass && (
        <ClassChat
          {...room}
          players={classmates}
          myId={state.profileId}
          open={chatOpen}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onOpenChange={open => {
            setChatOpen(open);
            if (!open) setRead(recent?.id);
          }}
        />
      )}
      {immersive && openModal === "menu" && (
        <DialogModal
          open
          title="캠퍼스 메뉴"
          maxWidthClass="max-w-4xl"
          onClose={() => setOpenModal(null)}
        >
          <div className="grid gap-3">
            {hud}
            {shortcuts}
            {reactions}
          </div>
        </DialogModal>
      )}

      {/* 기능별 모달 (활성 모달만 조건부 마운트해 비활성 모달 렌더/DOM 비용 제거) */}
      {openModal === "quiz_center" && (
        <QuizCenterModal
          open
          sfxEnabled={sfxEnabled}
          onClose={() => setOpenModal(null)}
          state={state}
          onStateUpdated={handleStateUpdated}
          onNewspaperCountChange={syncNewspaperCount}
        />
      )}
      {openModal === "bank" && (
        <BankModal
          open
          sfxEnabled={sfxEnabled}
          onClose={() => setOpenModal(null)}
          state={state}
          onStateUpdated={(next) => setState(next)}
        />
      )}
      {openModal === "shop" && (
        <ShopModal
          open
          sfxEnabled={sfxEnabled}
          onClose={() => setOpenModal(null)}
          state={state}
          onStateUpdated={(next) => setState(next)}
          onOpenWardrobe={() => {
            setWardrobeError(null);
            setOpenModal("wardrobe");
          }}
        />
      )}
      {openModal === "my_room" && (
        <MyRoomModal
          open
          onClose={() => setOpenModal(null)}
          state={state}
          onStateUpdated={(next) => setState(next)}
          onOpenReport={() => setOpenModal("report")}
          onOpenWardrobe={() => {
            setWardrobeError(null);
            setOpenModal("wardrobe");
          }}
        />
      )}
      {openModal === "wardrobe" && (
        <AvatarWardrobeModal
          open
          nickname={state.nickname}
          initialColor={state.avatarColor}
          initialEquipped={state.equipped}
          saving={wardrobeSaving}
          errorMessage={wardrobeError}
          onClose={() => setOpenModal(null)}
          onApply={handleSaveFreeAvatar}
        />
      )}
      {openModal === "report" && (
        <ReportModal open onClose={() => setOpenModal(null)} state={state} />
      )}
      {openModal === "day_advance" && (
        <DayAdvanceModal
          open
          onClose={() => {
            setOpenModal(null);
            setLatestDayAdvance(null);
          }}
          dayAdvance={latestDayAdvance}
          flashSale={state.pendingFlashSale}
          cash={state.cash}
          onStateUpdated={(next) => setState(next)}
        />
      )}
      {openModal === "onboarding" && (
        <OnboardingTutorialModal
          classroom={classroomOx}
          open
          nickname={state.nickname}
          gradeTrack={state.gradeTrack}
          program={state.program}
          programLocked={state.programLocked}
          onClose={dismissOnboarding}
          onStart={immersive ? enter : undefined}
          onQuickStart={(zone) => {
            dismissOnboarding();
            handleZoneActivate(zone);
          }}
        />
      )}
    </div>
  );
}
