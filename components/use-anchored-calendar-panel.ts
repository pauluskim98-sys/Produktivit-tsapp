"use client";

import { useLayoutEffect, useRef } from "react";
import { placeCalendarEditor, type CalendarPointer } from "@/lib/calendar-interactions";

export function useAnchoredCalendarPanel(anchor?:CalendarPointer|null) {
  const panel=useRef<HTMLElement>(null);
  useLayoutEffect(()=>{
    const element=panel.current;
    if(!anchor || !element)return;
    element.classList.add("calendar-anchored-choice");
    const place=()=>{
      const viewport={width:window.innerWidth,height:window.innerHeight};
      const {x,y}=placeCalendarEditor(anchor,element.getBoundingClientRect(),viewport);
      element.style.left=`${x}px`;
      element.style.top=`${y}px`;
    };
    place();
    const observer=new ResizeObserver(place);
    observer.observe(element);
    window.addEventListener("resize",place);
    return ()=>{
      observer.disconnect();
      window.removeEventListener("resize",place);
      element.classList.remove("calendar-anchored-choice");
      element.style.removeProperty("left");
      element.style.removeProperty("top");
    };
  },[anchor]);
  return panel;
}
