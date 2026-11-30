"use client";

import { useCallback, useRef } from "react";

export function usePeriodPreviewScroll(onStep: (direction: number) => void) {
  const step = useRef(onStep);
  step.current = onStep;
  return useCallback((element: HTMLDivElement | null) => {
    if (!element) return;
    let distance = 0;
    let lastStep = -Infinity;
    let lastWheel = -Infinity;
    const scroll = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      event.preventDefault();
      event.stopPropagation();
      const now = performance.now();
      const delta = event.deltaY * (event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? 80 : 1);
      if (now - lastWheel > 150 || Math.sign(distance) !== Math.sign(delta)) distance = 0;
      lastWheel = now;
      if (now - lastStep < 280) return;
      distance += delta;
      if (Math.abs(distance) < 34) return;
      step.current(Math.sign(distance));
      distance = 0;
      lastStep = now;
    };
    element.addEventListener("wheel", scroll, { passive: false });
    return () => element.removeEventListener("wheel", scroll);
  }, []);
}
