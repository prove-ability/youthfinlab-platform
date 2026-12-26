"use client";

import { useEffect, useRef, type ReactNode } from "react";

const PIXELS_PER_SECOND = 32;

type CarouselTrackProps = {
  primary: ReactNode;
  duplicate?: ReactNode;
  listClassName?: string;
  defaultDuration?: number;
};

export default function CarouselTrack({
  primary,
  duplicate,
  listClassName,
  defaultDuration = 60,
}: CarouselTrackProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const track = trackRef.current;
    const group = primaryRef.current;
    if (!track || !group) return;

    const measureWidth = () =>
      group.offsetWidth || group.getBoundingClientRect().width;

    let lastWidth = measureWidth();
    let anim: Animation | null = null;

    const startOrUpdate = (width: number) => {
      if (width <= 0) return;
      const durationMs = (width / PIXELS_PER_SECOND) * 1000;
      if (anim?.effect) {
        anim.effect.updateTiming({ duration: durationMs });
      } else if (typeof track.animate === "function") {
        track.style.animation = "none";
        anim = track.animate(
          [
            { transform: "translate3d(0, 0, 0)" },
            { transform: "translate3d(-50%, 0, 0)" },
          ],
          {
            duration: durationMs,
            iterations: Infinity,
            easing: "linear",
          }
        );
      } else {
        track.style.animationDuration = `${durationMs / 1000}s`;
      }
    };

    startOrUpdate(lastWidth);

    if (typeof ResizeObserver === "undefined") {
      return () => {
        anim?.cancel();
        track.style.animation = "";
      };
    }

    const observer = new ResizeObserver(() => {
      const width = measureWidth();
      if (!width || Math.abs(width - lastWidth) < 1) return;
      lastWidth = width;
      startOrUpdate(width);
    });

    observer.observe(group);

    return () => {
      observer.disconnect();
      anim?.cancel();
      track.style.animation = "";
    };
  }, [defaultDuration]);

  return (
    <div
      ref={trackRef}
      className="home-carousel-track"
      style={{ animationDuration: `${defaultDuration}s` }}
    >
      <ul ref={primaryRef} role="list" className={listClassName}>
        {primary}
      </ul>
      <ul role="list" aria-hidden="true" className={listClassName}>
        {duplicate ?? primary}
      </ul>
    </div>
  );
}
