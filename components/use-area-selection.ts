"use client";
import { representedTaskIds } from "@/lib/task-selection";
import { useEffect, useRef, useState, type PointerEvent } from "react";
const selectable="[data-task-id],[data-task-ids]";
function toggleSelection(current:string[], clicked:string[]) {
  if(!clicked.length)return [];
  return clicked.every((id)=>current.includes(id)) ? current.filter((id)=>!clicked.includes(id)) : [...new Set([...current,...clicked])];
}
export function useAreaSelection(
  enabled: boolean,
  ids: string[],
  onSelection: (ids: string[], keepMode?: boolean) => void,
) {
  const suppressClick = useRef(false);
  const start = useRef<{
    x: number;
    y: number;
    pointer: number;
    scope: HTMLElement;
    oneShot: boolean;
    taskIds: string[];
  } | null>(null);
  const [rect, setRect] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);
  useEffect(() => {
    const paint = () =>
      document
        .querySelectorAll<HTMLElement>("[data-task-id],[data-task-ids]")
        .forEach((el) =>
          el.classList.toggle(
            "group-selected",
            representedTaskIds(el.dataset.taskId, el.dataset.taskIds).some(
              (id) => ids.includes(id),
            ),
          ),
        );
    paint();
    const observer = new MutationObserver(paint);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-task-id", "data-task-ids"],
    });
    return () => {
      observer.disconnect();
    };
  }, [ids]);
  useEffect(() => {
    if (!enabled) {
      start.current = null;
      setRect(null);
    }
  }, [enabled]);
  const bounds = (x: number, y: number) => ({
    left: Math.min(start.current!.x, x),
    top: Math.min(start.current!.y, y),
    width: Math.abs(start.current!.x - x),
    height: Math.abs(start.current!.y - y),
  });
  return {
    rect,
    bind: {
      onPointerDownCapture: (e: PointerEvent<HTMLDivElement>) => {
        suppressClick.current=false;
        const target = e.target as HTMLElement;
        const task=target.closest<HTMLElement>(selectable);
        const journal=target.closest<HTMLElement>(".notebook-journal");
        const notePanel=target.closest<HTMLElement>(".calendar-bottom-notes");
        const controls=target.closest(".calendar-quick-filters,.notepad-size-grip,.note-splitter,.selection-toolbar,[role=menu]");
        if (controls) {
          if (enabled && e.button === 0) onSelection(ids, false);
          return;
        }
        if (!enabled && notePanel?.classList.contains("notes-below") && !task &&
            !target.closest("input,textarea,select,[contenteditable],button,a")) return;
        if (!enabled && ids.length) {
          if (task) return;
          onSelection([]);
          if (target.closest(".timeline-scroll,.calendar-overview,.note-todo-board")) {
            suppressClick.current = true;
            e.preventDefault();
            e.stopPropagation();
          }
          return;
        }
        if (!enabled || e.button !== 0) return;
        const scope = journal || notePanel || target.closest<HTMLElement>(
            '.note-todo-column,.notebook-column-scroll,.timeline-scroll,[role="dialog"],.sidebar,.period-overview,.calendar-overview,.calendar-category-bar',
          ) || e.currentTarget;
        if(!scope.querySelector(selectable)){
          onSelection([], false);
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.focus?.({preventScroll:true});
        window.getSelection()?.removeAllRanges();
        suppressClick.current = true;
        start.current = {
          x: e.clientX,
          y: e.clientY,
          pointer: e.pointerId,
          scope,
          oneShot: Boolean(notePanel || journal),
          taskIds: task ? representedTaskIds(task.dataset.taskId,task.dataset.taskIds) : [],
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        setRect(bounds(e.clientX, e.clientY));
      },
      onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
        if (start.current) {
          e.stopPropagation();
          setRect(bounds(e.clientX, e.clientY));
        }
      },
      onPointerUp: (e: PointerEvent<HTMLDivElement>) => {
        if (!start.current) return;
        e.preventDefault();
        e.stopPropagation();
        const r = bounds(e.clientX, e.clientY);
        const scope=start.current.scope;
        const selected = Array.from(scope.querySelectorAll<HTMLElement>(selectable))
          .filter((el) => {
            const b = el.getBoundingClientRect();
            return (
              b.width > 0 &&
              b.height > 0 &&
              el.offsetParent !== null &&
              getComputedStyle(el).visibility !== "hidden" &&
              b.right >= r.left &&
              b.left <= r.left + r.width &&
              b.bottom >= r.top &&
              b.top <= r.top + r.height
            );
          })
          .flatMap((el) =>
            representedTaskIds(el.dataset.taskId, el.dataset.taskIds),
          );
        const {taskIds:clickedIds,oneShot}=start.current;
        const singleClick=r.width < 4 && r.height < 4;
        start.current = null;
        setRect(null);
        e.currentTarget.releasePointerCapture(e.pointerId);
        onSelection(singleClick ? toggleSelection(ids,clickedIds) : [...new Set(selected)], !oneShot && (!singleClick || clickedIds.length > 0));
      },
      onClickCapture: (e: React.MouseEvent) => {
        const task=(e.target as Element).closest<HTMLElement>(selectable);
        if (
          (e.target as Element).closest(".selection-toolbar,.life-tabs,.calendar-quick-filters,.note-splitter") ||
          (!task && (e.target as Element).closest(".planner-toolbar") &&
            !(e.target as Element).closest(".header-date-preview"))
        )
          return;
        if (!enabled && !suppressClick.current && ids.length && task && e.detail>0) {
          e.preventDefault();e.stopPropagation();onSelection(toggleSelection(ids,representedTaskIds(task.dataset.taskId,task.dataset.taskIds)));return;
        }
        if (enabled && !suppressClick.current && !task &&
            (e.target as Element).closest(".calendar-bottom-notes input,.calendar-bottom-notes [contenteditable],.note-actions"))return;
        if (enabled || suppressClick.current) {
          suppressClick.current = false;
          e.preventDefault();
          e.stopPropagation();
        }
      },
      onPointerCancel: () => {
        if(start.current?.oneShot) onSelection(ids, false);
        start.current = null;
        setRect(null);
      },
    },
  };
}
