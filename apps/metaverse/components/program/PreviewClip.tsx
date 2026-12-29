"use client";

import { Coins, Pause, Play } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import styles from "./ProgramShowcase.module.css";

type ClipProps = {
  file: string;
  label: string;
  quiz?: { question: string; solution: string };
  playback: "auto" | "play" | "pause";
  onPlayback: (choice: "play" | "pause") => void;
};

// The two plaza captures use the same edit. The reveal starts when the players celebrate.
const questionAt = 1.5;
const revealAt = questionAt + 7;

// Media is cached for an hour. Change the revision whenever the captures change.
export function previewUrl(file: string, format: "webp" | "mp4") {
  return `/program/preview/${file}.${format}?v=2`;
}

export function PreviewClip({ file, label, quiz, playback, onPlayback }: ClipProps) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const intent = useRef(playback);
  const poster = previewUrl(file, "webp");

  useEffect(() => {
    const el = video.current;
    if (!el || failed) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    const sync = () => {
      if (
        !visible ||
        document.hidden ||
        intent.current === "pause" ||
        (motion.matches && intent.current === "auto")
      ) {
        el.pause();
        return;
      }
      // Some mobile browsers require a tap in low power mode. The play button stays available.
      el.muted = true;
      void el.play().catch(() => {});
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = !!entry && entry.intersectionRatio >= 0.2;
        sync();
      },
      { threshold: 0.2 },
    );
    // WebKit can finish a native loop with a paused seek to the first frame.
    // Reapply the same visibility, motion, and explicit pause checks as on initial play.
    const onSeeked = () => {
      if (el.loop && el.paused && el.currentTime < 0.1) sync();
    };
    // Closing the dialog can pause a decoder without changing its intersection ratio.
    // Recheck the new surface, including manual pause and reduced motion preferences.
    const reframe = () => {
      observer.unobserve(el);
      observer.observe(el);
    };
    el.addEventListener("finplay:reframe", reframe);
    el.addEventListener("seeked", onSeeked);
    observer.observe(el);
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      el.removeEventListener("finplay:reframe", reframe);
      el.removeEventListener("seeked", onSeeked);
      observer.disconnect();
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      el.pause();
    };
  }, [failed]);

  function toggle() {
    const el = video.current;
    if (!el) return;
    if (el.paused) {
      el.muted = true;
      void el.play().catch(() => {});
      intent.current = "play";
      onPlayback("play");
    } else {
      el.pause();
      intent.current = "pause";
      onPlayback("pause");
    }
  }

  return (
    <>
      {failed ? (
        <Image src={poster} alt={label} width={1280} height={720} unoptimized />
      ) : (
        <video
          ref={video}
          aria-label={label}
          width={1280}
          height={720}
          {...{ loading: "lazy" }}
          muted
          playsInline
          loop
          preload="none"
          poster={poster}
          src={previewUrl(file, "mp4")}
          onPlaying={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onError={() => setFailed(true)}
          onTimeUpdate={
            quiz
              ? (event) =>
                  setRemaining(Math.min(7, Math.max(0, Math.ceil(revealAt - event.currentTarget.currentTime))))
              : undefined
          }
        />
      )}
      {quiz && (
        <div className={styles.quiz} aria-hidden="true" data-result={failed || remaining === 0}>
          <strong>{failed || remaining === 0 ? "정답 O" : "OX 퀴즈"}</strong>
          <span>{failed || remaining !== 0 ? quiz.question : quiz.solution}</span>
          {!failed &&
            remaining !== null &&
            (remaining > 0 ? (
              <b>{remaining}초</b>
            ) : (
              <b>
                <Coins size={17} /> 보상 획득
              </b>
            ))}
        </div>
      )}
      {!failed && (
        <button
          type="button"
          className={styles.playback}
          onClick={toggle}
          aria-label={playing ? "영상 일시정지" : "영상 재생"}
        >
          {playing ? <Pause aria-hidden fill="currentColor" /> : <Play aria-hidden fill="currentColor" />}
        </button>
      )}
    </>
  );
}
