/**
 * @file Web Audio API 기반 경량 게임 효과음(SFX) 엔진 + localStorage 음소거 토글.
 * 외부 오디오 파일이나 의존성 없이 크롬북/아이패드/모바일에서 즉시 재생됩니다.
 */

const SFX_STORAGE_KEY = "yfl_metaverse_sfx_v1";

export type SoundEffectKind =
  | "quiz_correct"
  | "quiz_wrong"
  | "coin_deposit"
  | "shop_purchase"
  | "emote_pop"
  | "day_advance"
  | "speed_boost"
  | "discovery"
  | "jump";

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(resume = true): AudioContext | null {
  if (typeof window === "undefined") return null;
  // A held touch after reloading can reach a pad before the first touch-up.
  if (!sharedAudioCtx && window.navigator?.userActivation?.hasBeenActive === false) return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;

  if (!sharedAudioCtx) {
    try {
      // Specify the rate so browsers can skip querying the output device.
      sharedAudioCtx = new Ctor({ sampleRate: 48_000 });
    } catch {
      // Older WebKit and some audio devices require the default rate.
      try {
        sharedAudioCtx = new Ctor();
      } catch {
        return null;
      }
    }
  }
  if (resume && sharedAudioCtx.state === "suspended") {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

// Opening the audio device can block the first effect for hundreds of ms.
// Prepare it once after a town paint, never in the movement loop. On reload
// wait for an interaction; a suspended device must be resumed by a gesture.
export function prepareSoundEffects() {
  if (typeof window === "undefined" || !readSfxEnabledPreference() || sharedAudioCtx?.state === "running") return;
  let frame: number | undefined;
  let timer: number | undefined;
  const cleanup = () => {
    window.removeEventListener("pointerup", activate, true);
    window.removeEventListener("click", activate, true);
    window.removeEventListener("keydown", activate, true);
    if (frame !== undefined) window.cancelAnimationFrame(frame);
    window.clearTimeout(timer);
  };
  function activate() {
    if (sharedAudioCtx) {
      cleanup();
      if (readSfxEnabledPreference()) getAudioContext();
      return;
    }
    if (frame !== undefined) return;
    frame = window.requestAnimationFrame(() => {
      timer = window.setTimeout(() => {
        const ctx = readSfxEnabledPreference() && getAudioContext(false);
        if (!ctx || ctx.state !== "suspended") cleanup();
      }, 0);
    });
  }
  window.addEventListener("pointerup", activate, true);
  window.addEventListener("click", activate, true);
  window.addEventListener("keydown", activate, true);
  if (!sharedAudioCtx && window.navigator.userActivation?.hasBeenActive) activate();
  return cleanup;
}

export function readSfxEnabledPreference(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(SFX_STORAGE_KEY);
    if (raw === "0") return false;
    return true;
  } catch {
    return true;
  }
}

export function writeSfxEnabledPreference(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SFX_STORAGE_KEY, enabled ? "1" : "0");
  } catch {
    // ignore storage errors in restricted webviews
  }
}

interface ToneStep {
  freq: number;
  start: number;
  duration: number;
  type?: OscillatorType;
  gain?: number;
}

const SOUND_PATTERNS: Record<SoundEffectKind, readonly ToneStep[]> = {
  quiz_correct: [
    { freq: 523.25, start: 0, duration: 0.09, type: "triangle", gain: 0.14 },
    { freq: 659.25, start: 0.08, duration: 0.09, type: "triangle", gain: 0.14 },
    { freq: 783.99, start: 0.16, duration: 0.11, type: "triangle", gain: 0.15 },
    { freq: 1046.5, start: 0.25, duration: 0.22, type: "sine", gain: 0.16 },
  ],
  quiz_wrong: [
    { freq: 311.13, start: 0, duration: 0.13, type: "sine", gain: 0.1 },
    { freq: 261.63, start: 0.12, duration: 0.18, type: "sine", gain: 0.09 },
  ],
  coin_deposit: [
    { freq: 880, start: 0, duration: 0.07, type: "sine", gain: 0.12 },
    { freq: 1318.5, start: 0.07, duration: 0.18, type: "sine", gain: 0.13 },
  ],
  shop_purchase: [
    { freq: 587.33, start: 0, duration: 0.07, type: "triangle", gain: 0.12 },
    { freq: 880, start: 0.07, duration: 0.08, type: "triangle", gain: 0.12 },
    { freq: 1174.66, start: 0.15, duration: 0.18, type: "sine", gain: 0.14 },
  ],
  emote_pop: [
    { freq: 440, start: 0, duration: 0.05, type: "sine", gain: 0.08 },
    { freq: 720, start: 0.04, duration: 0.07, type: "sine", gain: 0.09 },
  ],
  day_advance: [
    { freq: 523.25, start: 0, duration: 0.1, type: "triangle", gain: 0.12 },
    { freq: 659.25, start: 0.1, duration: 0.1, type: "triangle", gain: 0.12 },
    { freq: 783.99, start: 0.2, duration: 0.12, type: "triangle", gain: 0.12 },
    { freq: 1046.5, start: 0.32, duration: 0.3, type: "triangle", gain: 0.14 },
  ],
  speed_boost: [
    { freq: 440, start: 0, duration: 0.06, type: "sine", gain: 0.1 },
    { freq: 660, start: 0.05, duration: 0.07, type: "sine", gain: 0.11 },
    { freq: 990, start: 0.1, duration: 0.12, type: "triangle", gain: 0.11 },
  ],
  discovery: [
    { freq: 587.33, start: 0, duration: 0.08, type: "triangle", gain: 0.12 },
    { freq: 783.99, start: 0.08, duration: 0.08, type: "triangle", gain: 0.13 },
    { freq: 1174.66, start: 0.16, duration: 0.22, type: "sine", gain: 0.15 },
  ],
  jump: [
    { freq: 340, start: 0, duration: 0.06, type: "sine", gain: 0.08 },
    { freq: 520, start: 0.05, duration: 0.08, type: "sine", gain: 0.07 },
  ],
};

export function playSoundEffect(kind: SoundEffectKind, enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const steps = SOUND_PATTERNS[kind];

  for (const step of steps) {
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();
    const volume = step.gain ?? 0.12;

    osc.type = step.type ?? "sine";
    osc.frequency.setValueAtTime(step.freq, now + step.start);

    gainNode.gain.setValueAtTime(0.0001, now + step.start);
    gainNode.gain.exponentialRampToValueAtTime(
      volume,
      now + step.start + 0.015,
    );
    gainNode.gain.exponentialRampToValueAtTime(
      0.0001,
      now + step.start + step.duration,
    );

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc.start(now + step.start);
    osc.stop(now + step.start + step.duration + 0.02);
  }
}
