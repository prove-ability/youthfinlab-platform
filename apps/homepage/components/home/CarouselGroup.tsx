"use client";

import { useEffect, useRef, type ComponentPropsWithoutRef } from "react";

const pixelsPerSecond = 32;

export default function CarouselGroup(props: ComponentPropsWithoutRef<"ul">) {
  const ref = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const group = ref.current;
    if (!group || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      const width = group.getBoundingClientRect().width;
      if (width) group.style.animationDuration = `${width / pixelsPerSecond}s`;
    });
    observer.observe(group, { box: "border-box" });
    return () => observer.disconnect();
  }, []);

  return <ul ref={ref} {...props} />;
}
