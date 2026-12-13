"use client";
import { representedTaskIds } from "@/lib/task-selection";
import { useEffect, useRef, useState, type PointerEvent } from "react";
const selectable="[data-task-id],[data-task-ids]";
type Bounds = Pick<DOMRect, "left" | "right" | "top" | "bottom">;

function visibleBounds(element:HTMLElement, scope:HTMLElement):Bounds|null {
  const box=element.getBoundingClientRect();
  const style=getComputedStyle(element);
  if(!box.width || !box.height || style.visibility!=="visible" || element.closest("[inert]"))return null;
  let {left,right,top,bottom}=box;
  for(let parent=element.parentElement;parent && parent!==scope;parent=parent.parentElement) {
    const {overflowX,overflowY}=getComputedStyle(parent);
    const clipX=/^(auto|scroll|hidden|clip)$/.test(overflowX);
    const clipY=/^(auto|scroll|hidden|clip)$/.test(overflowY);
    if(!clipX && !clipY)continue;
    const rect=parent.getBoundingClientRect();
    const x=rect.left+parent.clientLeft, y=rect.top+parent.clientTop;
    if(clipX){left=Math.max(left,x);right=Math.min(right,x+parent.clientWidth);}
    if(clipY){top=Math.max(top,y);bottom=Math.min(bottom,y+parent.clientHeight);}
    if(right<=left || bottom<=top)return null;
  }
  return {left,right,top,bottom};
}

function toggleSelection(current:string[], clicked:string[]) {
  if(!clicked.length)return [];
  return clicked.every((id)=>current.includes(id)) ? current.filter((id)=>!clicked.includes(id)) : [...new Set([...current,...clicked])];
}
export function useAreaSelection(
  enabled: boolean,
  ids: string[],
  onSelection: (ids: string[], keepMode?: boolean) => void,
) {
  const textDrag=useRef<{pointer:number;first:HTMLElement;scope:HTMLElement}|null>(null);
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
      document.querySelectorAll<HTMLElement>(selectable).forEach(el=>{
        const selected=representedTaskIds(el.dataset.taskId,el.dataset.taskIds).some(id=>ids.includes(id));
        if(el.classList.contains("group-selected")!==selected)el.classList.toggle("group-selected",selected);
      });
    paint();
    const observer = new MutationObserver(records=>{
      if(records.some(record=>record.type==="childList" || (record.target as HTMLElement).matches(selectable)))paint();
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "data-task-id", "data-task-ids"],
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
        textDrag.current=null;
        const target = e.target as HTMLElement;
        const noteText=target.closest(".planner-notepad :is(textarea,[contenteditable=true])");
        if(!enabled && e.button===0 && noteText){
          if(target.closest("[data-checklist-destination] [data-notebook-todo].group-selected"))return;
          if(ids.length)onSelection([]);
          return;
        }
        if(!enabled && e.button===0 && target.closest("textarea,[contenteditable=true]")) {
          const first=target.closest<HTMLElement>(selectable);
          const scope=target.closest<HTMLElement>(".journal-mood-points,.notebook-column,.journal-writing");
          if(first && scope)textDrag.current={pointer:e.pointerId,first,scope};
        }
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
        const scope=target.closest<HTMLElement>('[aria-modal="true"]') || e.currentTarget;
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
        if (start.current?.pointer===e.pointerId) {
          e.stopPropagation();
          setRect(bounds(e.clientX, e.clientY));
        }
      },
      onPointerUpCapture: (e:PointerEvent<HTMLDivElement>)=>{
        const drag=textDrag.current;
        textDrag.current=null;
        if(!drag || drag.pointer!==e.pointerId)return;
        const last=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>(selectable);
        if(!last || last===drag.first || !drag.scope.contains(last))return;
        const rows=Array.from(drag.scope.querySelectorAll<HTMLElement>(selectable));
        const first=rows.indexOf(drag.first), end=rows.indexOf(last);
        if(first<0 || end<0)return;
        const range=rows.slice(Math.min(first,end),Math.max(first,end)+1).filter(row=>visibleBounds(row,drag.scope));
        if(range.length<2)return;
        e.preventDefault();
        e.stopPropagation();
        suppressClick.current=true;
        e.currentTarget.focus({preventScroll:true});
        window.getSelection()?.removeAllRanges();
        onSelection([...new Set(range.flatMap(row=>representedTaskIds(row.dataset.taskId,row.dataset.taskIds)))],false);
      },
      onPointerUp: (e: PointerEvent<HTMLDivElement>) => {
        if (start.current?.pointer!==e.pointerId) return;
        e.preventDefault();
        e.stopPropagation();
        const r = bounds(e.clientX, e.clientY);
        const scope=start.current.scope;
        const selected = Array.from(scope.querySelectorAll<HTMLElement>(selectable))
          .filter(el=>{
            const b=visibleBounds(el,scope);
            return b && b.right>=r.left && b.left<=r.left+r.width &&
              b.bottom>=r.top && b.top<=r.top+r.height;
          })
          .flatMap(el=>representedTaskIds(el.dataset.taskId,el.dataset.taskIds));
        const {taskIds:clickedIds,oneShot}=start.current;
        const singleClick=r.width < 4 && r.height < 4;
        start.current = null;
        setRect(null);
        e.currentTarget.releasePointerCapture(e.pointerId);
        onSelection(singleClick ? toggleSelection(ids,clickedIds) : [...new Set(selected)], !oneShot && (!singleClick || clickedIds.length > 0));
      },
      onClickCapture: (e: React.MouseEvent) => {
        if (suppressClick.current) {
          suppressClick.current=false;
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        const task=(e.target as Element).closest<HTMLElement>(selectable);
        if(!enabled && (e.target as Element).closest(".planner-notepad :is(textarea,[contenteditable=true])") &&
          !task?.matches("[data-checklist-destination] [data-notebook-todo].group-selected"))return;
        if (
          (e.target as Element).closest(".selection-toolbar,.life-tabs,.calendar-quick-filters,.note-splitter") ||
          (!task && (e.target as Element).closest(".planner-toolbar") &&
            !(e.target as Element).closest(".header-date-preview"))
        )
          return;
        if (!enabled && ids.length && task && e.detail>0) {
          e.preventDefault();e.stopPropagation();onSelection(toggleSelection(ids,representedTaskIds(task.dataset.taskId,task.dataset.taskIds)));return;
        }
        if (enabled && !task &&
            (e.target as Element).closest(".calendar-bottom-notes input,.calendar-bottom-notes [contenteditable],.note-actions"))return;
        if (enabled) {
          e.preventDefault();
          e.stopPropagation();
        }
      },
      onPointerCancel: () => {
        textDrag.current=null;
        if(start.current?.oneShot) onSelection(ids, false);
        start.current = null;
        setRect(null);
      },
    },
  };
}
