"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUp, ChevronRight, CircleHelp, Gamepad2, Gem, House, Landmark, MapPin, Maximize, Menu, MessagesSquare, Minimize, ShoppingBag, Trophy, Users, Wallet, Zap } from "lucide-react";
import { DialogModal } from "@/components/ui/DialogModal";
import { useCampusScreen } from "@/lib/campus-screen";
import { clearEntryDraft } from "@/lib/entry-recovery";
import { CampusPad } from "@/lib/campus-pad";
import { SPRINT_MS, type SprintState } from "@/lib/campus-boost";
import { LiveOxPanel, OxRecoveryNotice, useLiveOx } from "@/components/metaverse/LiveOxPanel";
import { classOxCenter, company, districtZones, station } from "@/lib/yeouido";
import { YEOUIDO_PLACES, type YeouidoPlace } from "@/lib/yeouido-missions";
import { YeouidoGuide, type Destination } from "@/components/modals/YeouidoGuide";
import { YeouidoMissionModal } from "@/components/modals/YeouidoMissionModal";
import { campusDiscovery, campusZones } from "@/lib/campus";
import { logoutMetaverse } from "@/actions/auth";
import {
  saveAvatarAndRoom,
  switchGradeTrack,
  type SubmitQuizResult,
  type TownStateDto,
} from "@/actions/game";
import {
  finplayMapTheme,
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
  type GradeTrack,
  type Point2D,
  type TownDiscoverySpot,
  type TownEmote,
  type TownZoneId,
} from "@repo/utils/metaverse";
import {
  playSoundEffect,
  prepareSoundEffects,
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
import { RecoverReport } from "./FinalReport";
import { DayAdvanceModal } from "@/components/modals/DayAdvanceModal";
import { OnboardingTutorialModal } from "@/components/modals/OnboardingTutorialModal";

const zoneIcons = { bank: Landmark, quiz_center: CircleHelp, shop: ShoppingBag, ox_plaza: Trophy, my_room: House };

export function TownClient({ initialState, leaveReport }: { initialState: TownStateDto; leaveReport: () => Promise<void> }) {
  const [ended, setEnded] = useState(false);
  const finish = useCallback(() => setEnded(true), []);
  // Release the socket, fullscreen and scroll lock before reading the report.
  if (ended) return <RecoverReport profileId={initialState.profileId} leaveReport={leaveReport} />;
  return <ActiveTown initialState={initialState} onEnd={finish} />;
}

function ActiveTown({ initialState, onEnd }: { initialState: TownStateDto; onEnd: () => void }) {
  const router = useRouter();
  const { immersive, enter, exit } = useCampusScreen(true);
  useEffect(clearEntryDraft, []);
  const [state, setState] = useState<TownStateDto>(initialState);
  const adult = state.program?.audience === "adult";
  const city = finplayMapTheme(state.program)==="yeouido";
  const spawn = city ? station : PLAYER_SPAWN;
  const zones = city ? districtZones : campusZones(adult);
  const [routeRequest, setRouteRequest] = useState<Destination>();
  const [mission, setMission] = useState<YeouidoPlace>("bank");
  const [completed, setCompleted] = useState<string[]>([]);
  const progressKey = `finplay:yeouido:visits:${state.profileId}`;
  useEffect(() => {
    if (!city) return;
    try {
      const saved:unknown = JSON.parse(localStorage.getItem(progressKey) ?? "[]");
      if (Array.isArray(saved)) setCompleted(YEOUIDO_PLACES.filter(place => saved.includes(place)));
    } catch { /* The session works with storage disabled. */ }
  }, [city, progressKey]);
  const completeMission = (place: YeouidoPlace) => {
    if (completed.includes(place)) return;
    const next = [...completed,place];
    setCompleted(next);
    try { localStorage.setItem(progressKey,JSON.stringify(next)); } catch { /* Session only. */ }
  };
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);
  const [activeZone, setActiveZone] = useState<TownZoneId | null>(null);
  const [oxPad, setOxPad] = useState<"O" | "X" | null>(null);
  const [pad] = useState(() => new CampusPad());
  const [showTouchPad, setShowTouchPad] = useState(false);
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
    | "mission"
    | "guide"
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
  useEffect(() => {
    if (sfxEnabled) return prepareSoundEffects();
  }, [sfxEnabled]);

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
  const latestPosRef = useRef<Point2D>({ ...spawn });
  const inClass = state.classStatus === "active";
  const room = useClassroom(inClass, state.profileId, JSON.stringify([state.equipped, state.avatarColor]), latestPosRef);
  useEffect(() => {
    if (room.ended) onEnd();
  }, [room.ended, onEnd]);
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

  const { checkAccess, live, ended, replaced } = room;
  const pushPresence = useCallback(async (emote?: TownEmote) => {
    const now = Date.now();
    lastPostMsRef.current = now;
    posDirtyRef.current = false;
    try {
      const res = await fetch("/api/presence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          x: Math.round(latestPosRef.current.x),
          y: Math.round(latestPosRef.current.y),
          ...(emote ? { emote } : {}),
        }),
      });
      if (inClass) checkAccess(res);
    } catch {
      // 오프라인/일시적 네트워크 지연은 조용히 무시
    }
  }, [inClass, checkAccess]);

  useEffect(() => {
    if (replaced || ended) return;
    let pending: AbortController | undefined;
    let lastRoster: string | undefined;

    const fetchClassmates = async () => {
      if (document.hidden || pending || live.current) return;
      const controller = new AbortController();
      pending = controller;
      const timeout = window.setTimeout(() => controller.abort(), 15_000);
      try {
        const res = await fetch("/api/presence", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) {
          if (inClass && !controller.signal.aborted) checkAccess(res);
          return;
        }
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
    window.addEventListener("online", onVisibility);

    return () => {
      pending?.abort();
      clearInterval(pollTimer);
      clearInterval(heartbeatTimer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", onVisibility);
      if (emoteClearTimerRef.current) {
        clearTimeout(emoteClearTimerRef.current);
      }
    };
  }, [state.profileId, inClass, live, replaced, ended, checkAccess, pushPresence]);

  const handlePositionSample = (pos: Point2D, meetingVersion?: string) => {
    latestPosRef.current = pos;
    posDirtyRef.current = true;
    if (meetingVersion !== undefined) room.syncMove.current(meetingVersion);
  };

  const handleSendEmote = (emote: TownEmote) => {
    if (room.replaced || room.ended) return;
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

  // Teacher-led OX always arrives via this class's authenticated room.
  const ox = room.ox;
  const oxCenter = classOxCenter(city);
  const meeting = useMemo(() => ox && (ox.phase === "lobby" || ox.phase === "playing" || ox.resume)
    ? { point: ox.resume ?? oxCenter, version: ox.version }
    : undefined, [ox, oxCenter]);
  const [pendingDay, setPendingDay] = useState<DayAdvanceResult | null>(null);
  const applyReward = useCallback((res: SubmitQuizResult, current: boolean) => {
    setState(res.state);
    if (res.dayAdvance) setPendingDay(res.dayAdvance);
    if (current) playSoundEffect(res.isCorrect ? "quiz_correct" : "quiz_wrong", sfxEnabled);
  }, [sfxEnabled]);
  const clock = useLiveOx(room, applyReward);
  const classOxActive = clock.playing;
  const oxLocked = clock.locked || room.replaced || room.ended;
  const ownedItemIds = state.ownedItems.map((i) => i.itemId);

  // A first-time participant can reload after the deadline, before the
  // result has reached the ledger. Keep onboarding off their explanation.
  const showRecovery = !room.replaced && clock.restored.length > 0;
  const hasClassResult = Boolean(ox?.result?.receipt) || showRecovery;
  useEffect(() => {
    if (hasClassResult) setOpenModal(current => current === "onboarding" ? null : current);
  }, [hasClassResult]);

  useEffect(() => {
    if (!meeting && !room.replaced) return;
    setChatOpen(false);
    setOpenModal(null);
    setActiveDiscovery(null);
    setRouteRequest(undefined);
  }, [meeting, room.replaced]);

  const showDay = useCallback(() => {
    if (!pendingDay || oxLocked || openModal || chatOpen) return;
    setPendingDay(null);
    setLatestDayAdvance(pendingDay);
    setOpenModal("day_advance");
    playSoundEffect("day_advance", sfxEnabled);
  }, [pendingDay, oxLocked, openModal, chatOpen, sfxEnabled]);

  // The 4s movement lock can expire just as a returning participant sees
  // the explanation. Leave it readable until the teacher ends the quiz.
  useEffect(() => {
    if (!ox && !showRecovery) showDay();
  }, [ox, showRecovery, showDay]);

  const handleStateUpdated = (
    nextState: TownStateDto,
    dayAdvance?: DayAdvanceResult | null,
  ) => {
    setState(nextState);
    if (dayAdvance) setPendingDay(dayAdvance);
  };

  const handleOxPadChange = (next: "O" | "X" | null) => {
    setOxPad(next);
    if (classOxActive) room.syncMove.current();
  };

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

  const handleZoneActivate = (zone: TownZoneId) => {
    if (switching || classOxActive || oxLocked) return;
    if (zone === "ox_plaza") {
      walkToDestination({ point: oxCenter });
      return;
    }
    if (city) {
      setMission(company[zone]);
      setOpenModal("mission");
    } else setOpenModal(zone);
  };

  const walkToDestination = (destination: Destination) => {
    setOpenModal(null);
    setRouteRequest(destination);
  };

  const handlePlaceShortcut = (zone: TownZoneId) => {
    if (city && zone !== "ox_plaza") setOpenModal(zone);
    else handleZoneActivate(zone);
  };

  const handleSwitch = async (choice: GradeTrack) => {
    if (switching || ox || state.programLocked || state.classStatus !== "active") return;
    setSwitchError(null);
    setSwitching(true);
    try {
      const res = await switchGradeTrack(choice);
      if (!res.success) {
        setSwitchError(res.error);
        return;
      }
      setState(res.state);
    } catch {
      setSwitchError("코스를 변경하지 못했습니다. 연결을 확인하고 다시 시도해 주세요.");
    } finally {
      setSwitching(false);
    }
  };

  const handleLogout = async () => {
    await logoutMetaverse();
    exit();
    router.push("/");
  };

  const activeZoneDef = zones.find((z) => z.id === activeZone && z.id !== "ox_plaza") ?? null;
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
      quizInProgress={Boolean(ox)}
      onLogout={handleLogout}
    />
  );

  const reactions = (
    <div className="fp-reactions">
      <div role="group" aria-label="참여자에게 이모티콘 보내기">
        {TOWN_EMOTES.map((emote) => (
          <button
            key={emote}
            type="button"
            onClick={() => handleSendEmote(emote)}
            aria-label={`이모티콘 ${emote} 보내기`}
            data-active={playerEmote === emote || undefined}
          >
            {emote}
          </button>
        ))}
      </div>
      <div>
        <button type="button" onClick={handleTriggerJump} title="아바타 점프 (Shift 키)">
          <ArrowUp size={16} aria-hidden="true"/>점프
        </button>
        <button type="button" onClick={() => {
            setOpenModal(null);
            setShowTouchPad((prev) => !prev);
          }}
          aria-pressed={showTouchPad}
          className="fp-pad-choice"
        >
          <Gamepad2 size={17} aria-hidden="true"/>터치패드 {showTouchPad ? "숨기기" : "열기"}
        </button>
      </div>
    </div>
  );

  const shortcuts = (
    <section className="fp-places" inert={classOxActive || oxLocked || switching} aria-label={city ? "여의도 금융지구 바로가기" : "캠퍼스 바로가기"}>
      <h3>장소 바로가기</h3>
      <div className="fp-places-list">
        {city && <button type="button" onClick={() => setOpenModal("guide")}>
          <MapPin size={18} aria-hidden />금융지구 지도 · 탐방 {completed.length}/4<ChevronRight size={16} aria-hidden/>
        </button>}
        {(city ? [
          {id:"ox_plaza",label:"OX 광장"}, {id:"quiz_center",label:"단답 퀴즈"},
          {id:"bank",label:"저축 계좌"}, {id:"shop",label:"상점"}, {id:"my_room",label:"마이룸"},
        ] as const : zones).map((z) => {
          const Icon = zoneIcons[z.id];
          return (
            <button key={z.id} type="button" onClick={() => handlePlaceShortcut(z.id)}
              aria-label={z.id === "ox_plaza" ? z.label + (city ? "으로 이동" : "로 이동") : z.label} data-active={!city && activeZone === z.id || undefined}
            >
              <Icon size={18} aria-hidden="true"/>
              {z.label}{z.id === "ox_plaza" && (city ? "으로 이동" : "로 이동")}
              <ChevronRight aria-hidden="true" size={16} />
            </button>
          );
        })}
      </div>
      <p>
        방향키나 방향 패드로 걷고, 지도를 눌러 이동하세요.
        파란 발판을 지나면 {SPRINT_MS / 1000}초 동안 달립니다.
        <span className="fp-keys">WASD 이동 · Shift 점프 · 1~5 이모티콘 · Space 입장</span>
      </p>
    </section>
  );

  if (room.ended) {
    return <p role="status" className="p-6 text-center">수업 정보를 확인하고 있어요.</p>;
  }

  return (
    <div
      data-touch-pad={showTouchPad}
      data-sprinting={sprint !== "idle" || undefined}
      className={
        immersive
          ? "fp-immersive"
          : "fp-window mx-auto flex min-h-dvh max-w-5xl flex-col gap-3 px-3 py-3 sm:px-4"
      }
    >
      {!immersive && <div className="contents" inert={classOxActive || oxLocked}>{hud}</div>}

      <div className={immersive ? "fp-events" : "contents"}
        data-class-quiz={ox || room.replaced || showRecovery ? "active" : undefined}>
        {state.classStatus !== "active" && (
          <div className="rounded-xl bg-amber-50 px-4 py-2.5 text-xs text-[var(--hint)] ring-1 ring-amber-200">
            ℹ️ 현재 세션이 종료(또는 준비 중) 상태입니다. 금융 리포트와 거래
            내역서는 자유롭게 확인할 수 있어요.
          </div>
        )}

        {room.replaced && (
          <section className="fp-round flex flex-wrap items-center justify-between gap-2 text-sm">
            <p role="alert" className="font-bold">다른 탭에서 수업에 참여 중이에요.</p>
            <button type="button" onClick={() => window.location.reload()}
              className="min-h-11 rounded-lg bg-[var(--primary)] px-4 font-bold text-[var(--on-primary)]">
              이 탭에서 다시 참여
            </button>
          </section>
        )}
        {ox && <LiveOxPanel key={ox.phase + ox.version + room.connected} round={ox} clock={clock} pad={oxPad}
          connected={room.connected} immersive={immersive}
          onViewDay={pendingDay && ox.result ? showDay : undefined} />}
        {showRecovery && (!ox || ox.phase === "lobby") && <OxRecoveryNotice clock={clock} standalone />}
        {/* 숨겨진 금융 보물 포인트 발견 토스트 */}
        {activeDiscovery && (
          <section
            role="status"
            data-expanded={tipExpanded}
            className="fp-discovery flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3"
          >
            <button
              type="button"
              className="fp-tip-open hidden min-h-11 w-full items-center justify-center gap-1 text-sm font-semibold"
              onClick={() => setTipExpanded(true)}
            >
              {activeDiscovery.emoji} 보물 발견 · 팁 보기
            </button>
            <div className="flex min-w-0 flex-1 basis-72 items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)] text-xl">
                {activeDiscovery.emoji}
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-[color:var(--primary)]">
                    보물 발견 ({discoveredSpotIds.length}/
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
              className="min-h-11 rounded-md bg-[var(--primary)] px-4 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]"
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
          city={city}
          routeRequest={routeRequest}
          meeting={meeting}
          nickname={state.nickname}
          avatarColor={state.avatarColor}
          equipped={state.equipped}
          ownedItemIds={ownedItemIds}
          classmates={classmates}
          myId={inClass ? state.profileId : undefined}
          messages={inClass && !classOxActive && !oxLocked ? room.messages : undefined}
          muted={room.muted}
          onClassmate={inClass && !classOxActive && !oxLocked ? openChat : undefined}
          showNpcs={false}
          discoveredSpotIds={city ? completed : discoveredSpotIds}
          playerEmote={playerEmote}
          jumpTrigger={jumpTrigger}
          pad={pad}
          oxRoundActive={classOxActive}
          deadline={classOxActive ? ox?.endsAt : undefined}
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
              onClick={(event) => { event.currentTarget.focus({ preventScroll: true }); setOpenModal("menu"); }}
            >
              <Menu size={19} aria-hidden="true" /> 메뉴
            </button>
          )}
          <button
            type="button"
            onClick={immersive ? exit : enter}
            className="fp-fullscreen"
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
              <Wallet size={16} aria-hidden="true"/>현금 {formatWon(state.cash)}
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
        <div className="fp-badges">
          <div>
            {city ? <button className="fp-guide" type="button" aria-haspopup="dialog"
              disabled={classOxActive || oxLocked} onClick={() => setOpenModal("guide")}>
              <MapPin aria-hidden="true" size={14}/>여의도 지도<ChevronRight size={13} aria-hidden />
            </button> : <><MapPin aria-hidden="true" size={14}/><span>{campusFloor}</span>
            <span>{campusFloor === "2F" ? (adult ? "아레나 · 금융 센터" : "체육관 · 교실동") : "운동장 · 캠퍼스"}</span></>}
          </div>
          <div>
            <Users aria-hidden="true" size={14}/>
            <span>{adult ? "참여자" : "우리 반"} {classmates.length + 1}명{!adult && " 참여 중"}</span>
          </div>
          <div>
            <Gem aria-hidden="true" size={14}/>
            {city ? <span>탐방 {completed.length}/4</span> : <><span>{discoveredSpotIds.length >= TOWN_DISCOVERY_SPOTS.length ? "캠퍼스 탐험가!" : "보물"}</span>
            <span>{discoveredSpotIds.length}/{TOWN_DISCOVERY_SPOTS.length}</span></>}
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

        <button
          type="button"
          onClick={() => {
            setWardrobeError(null);
            setOpenModal("wardrobe");
          }}
          aria-label="무료 아바타 스타일 꾸미기 열기"
          disabled={classOxActive || oxLocked}
          className="fp-closet"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-md bg-[var(--subtle)]">
            <Avatar3DSnapshot
              color={state.avatarColor}
              equipped={state.equipped}
              size={38}
            />
          </span>
          <span>캐릭터 꾸미기</span>
        </button>

        {/* 구역 진입 시 하단 플로팅 액션 버튼 */}
        {activeZone === "ox_plaza" && inClass && !ox && !room.replaced && !showRecovery && (
          <div className="fp-zone pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-3">
            <p role="status" className="rounded-xl bg-white px-3 py-2 text-center text-xs font-bold text-emerald-900 shadow">
              {room.connected ? "OX 퀴즈 · 강사 출제 대기 중" : "수업 연결 중"}
            </p>
          </div>
        )}
        {activeZoneDef && !classOxActive && !oxLocked && (
          <div className="fp-zone pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-3">
            <button
              type="button"
              onClick={() => handleZoneActivate(activeZoneDef.id)}
              className="fp-enter-zone"
            >
              <MapPin size={17} aria-hidden="true" />
              <span>
                {activeZoneDef.label} 들어가기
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
            if (activeZoneDef) handleZoneActivate(activeZoneDef.id);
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
          title={city ? "여의도 금융지구 메뉴" : "캠퍼스 메뉴"}
          maxWidthClass="max-w-2xl"
          onClose={() => setOpenModal(null)}
        >
          <div className="fp-menu">
            {hud}
            {shortcuts}
            {reactions}
          </div>
        </DialogModal>
      )}

      {/* 기능별 모달 (활성 모달만 조건부 마운트해 비활성 모달 렌더/DOM 비용 제거) */}
      {openModal === "guide" && <YeouidoGuide completed={completed}
        onClose={() => setOpenModal(null)} onWalk={walkToDestination} />}
      {openModal === "mission" && <YeouidoMissionModal place={mission} completed={completed}
        onComplete={completeMission} onClose={() => setOpenModal(null)} />}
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
          classroom
          open
          nickname={state.nickname}
          gradeTrack={state.gradeTrack}
          program={state.program}
          programLocked={state.programLocked}
          onClose={dismissOnboarding}
          onStart={immersive ? enter : undefined}
          onQuickStart={(zone) => {
            dismissOnboarding();
            if (city && zone === "quiz_center") setOpenModal(zone);
            else handleZoneActivate(zone);
          }}
        />
      )}
    </div>
  );
}
