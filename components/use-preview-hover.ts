
"use client";

import { useEffect, useRef } from "react";

export function usePreviewHover(close:()=>void) {
  const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const cancel=()=>clearTimeout(timer.current);
  useEffect(()=>()=>clearTimeout(timer.current),[]);
  return {
    onPointerEnter:cancel,
    onPointerLeave:()=>{
      cancel();
      timer.current=setTimeout(close,300);
    },
  };
}
