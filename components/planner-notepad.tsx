"use client";
import { addChecklistBoxAtCaret, finishChecklistLine, splitNotebookLine, sliceNoteRuns, withoutChecklistBox } from "@/lib/note-format";
import { moodPresentation, type NotebookLesson, type NotebookMood } from "@/lib/notebook-layout";
import NotebookAddRow from "./notebook-add-row";
import NotebookPicture, { isNotePicture, noteAttachment, type NotePicture } from "./notebook-picture";
import ColorSwatches from "@/components/color-swatches";
import { useEffect, useId, useRef, useState } from "react";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { ChevronLeft, ChevronRight, Paperclip } from "lucide-react";
import type { Todo } from "@/lib/types";
import PeriodTask from "./period-task";
import RichNoteLine, { type NoteRun, type TodoFlag } from "./rich-note-line";
import { noteFontCss, type NoteFont, type NotePreferences } from "@/lib/note-todos";
import { parkedNoteTag } from "@/lib/planner-day";
import { record } from "@/lib/client-history";
import { NoteTodoCheck } from "./note-todo-board";
import { focusNotebookText, notebookTextPoint, notebookTextRange, type NotebookTextRange } from "./notebook-text-range";
type Line = { text:string; moodStrong?:true; box:boolean; flag?:TodoFlag; plain?:boolean; done?:boolean; size?:number; bold?:boolean; italic?:boolean; color?:string; taskId?:string; picture?:NotePicture; heading?:string; height?:number; resizable?:boolean; columnHeading?:boolean; lesson?:NotebookLesson; mood?:NotebookMood; runs?:NoteRun[] };
const prefix="lifemap-lines:v1\n";
const blank=(text="",box=false):Line=>({text,box});
export function readNoteLines(value:string):Line[] {
  if(value.startsWith(prefix)) { try { const data=JSON.parse(value.slice(prefix.length)); if(Array.isArray(data)&&data.length&&data.every((l)=>l && typeof l.text==="string")) return data; } catch {} }
  return value.split(/\r?\n/).map((text)=>blank(text));
}
export function legacyNoteTodoId(noteDate:string,index:number){
  return `note-checkbox:${noteDate}:${index}`;
}
export type RegisterNotebookSelection=(key:string,remove:((ids:string[])=>Promise<{before:string;after:string}>)|null)=>void;
export function withoutNotebookLines(value:string,noteDate:string,ids:string[]){
  const remaining=readNoteLines(value).flatMap((line,index)=>{
    if(line.taskId || !ids.includes(legacyNoteTodoId(noteDate,index)))return [line];
    return line.heading || line.resizable || line.height || line.columnHeading
      ? [{...blank(),resizable:line.resizable,height:line.height,columnHeading:line.columnHeading}]
      : [];
  });
  return prefix+JSON.stringify(remaining.length?remaining:[blank()]);
}

export type ChecklistDrop = {key:string; index:number};
export type NotebookChecklistSource = {
  getText:()=>string;
  flush:()=>Promise<boolean>;
  todoMode:boolean;
  heading?:string;
  titled:boolean;
};
export function moveNotebookChecklist(
  sources: Map<string,NotebookChecklistSource>, ids:string[], target:ChecklistDrop,
){
  const selection=new Set(ids);
  const items: Line[]=[];
  const selectedRows=new Map<string,Set<number>>();
  const originals=new Map<string,{value:string;lines:Line[];heading:number}>();
  for (const [key,source] of sources) {
    if(key!==target.key && !ids.some(id=>id.startsWith("note-checkbox:"+key+":")))continue;
    const value=source.getText(), lines=readNoteLines(value);
    const heading=columnHeadingIndex(lines,source.heading);
    originals.set(key,{value,lines,heading});
    lines.forEach((line,index)=>{
      const isBox=line.box || (source.todoMode && !line.plain);
      if(!selection.has(legacyNoteTodoId(key,index)) || !isBox || !line.text.trim() || line.done ||
        index===heading || (source.titled && index===0) || line.taskId || line.picture || line.lesson || line.mood || noteAttachment(line.text))return;
      selectedRows.set(key,(selectedRows.get(key) ?? new Set()).add(index));
      items.push({...line,box:true,plain:undefined,columnHeading:undefined,heading:undefined,resizable:undefined,height:undefined});
    });
  }
  if(!items.length || !originals.has(target.key))return null;
  const changes=[];
  let nextIds:string[]=[];
  for(const [key,{value,lines,heading}] of originals) {
    const selected=selectedRows.get(key) ?? new Set<number>();
    if(key!==target.key && !selected.size)continue;
    const retain=(line:Line,index:number)=>!selected.has(index) ? [line] :
      line.heading || line.resizable || line.height ? [{...withoutChecklistBox(blank()),heading:line.heading,resizable:line.resizable,height:line.height}] : [];
    const rows=lines.flatMap(retain);
    if(key===target.key){
      const index=Math.max(heading+1,Math.min(lines.length,target.index));
      const position=lines.slice(0,index).flatMap(retain).length;
      rows.splice(position,0,...items);
      nextIds=items.map((_,offset)=>legacyNoteTodoId(key,position+offset));
    }
    const content=serializeNoteLines(rows);
    if(content!==value)changes.push({date:key,before:value,content});
  }
  return {changes,ids:nextIds};
}

function LegacyTodoLine({id,line,noteDate,index,onToggle,onMove}:{id:string;line:Line;noteDate:string;index:number;onToggle:()=>void;onMove:(index:number)=>void}){
  const drag=useDraggable({id,data:{legacyTodo:{id,noteDate,index,title:line.text,done:!!line.done}}});
  const drop=useDroppable({id:`drop:${id}`,data:{kind:"legacy-note-row",noteDate,index,onMove,priority:true}});
  return <div ref={drop.setNodeRef} data-task-id={id} className={`note-todo-row legacy-note-todo${drop.isOver?" note-todo-over":""}`}>
    <button type="button" ref={drag.setNodeRef} {...drag.attributes} {...drag.listeners} aria-pressed={!!line.done}
      style={{opacity:drag.isDragging?.35:1}} onClick={onToggle}><NoteTodoCheck done={!!line.done}/>
      <span className={line.done?"note-todo-done":undefined}>{line.text}</span>
    </button>
  </div>;
}
export function withNotebookMood(value:string,mood:NotebookMood|null,date:string) {
  const lines=readNoteLines(value).filter(line=>line.mood?.date!==date);
  if(mood)lines.push({...blank(),mood});
  return serializeNoteLines(lines);
}
export function serializeNoteLines(lines:Line[]){
  return prefix+JSON.stringify(lines.length ? lines : [blank()]);
}
const notebookClipboardType="application/x-lifemap-notebook-lines";
let copiedNotebookLines:{token:string;lines:Line[]}|undefined;
export function copyNotebookLines(clipboard:DataTransfer, lines:Line[]) {
  const token=crypto.randomUUID();
  copiedNotebookLines={token,lines:structuredClone(lines)};
  clipboard.setData(notebookClipboardType,token);
  clipboard.setData("text/plain",lines.map(line=>line.text || line.picture?.name || "").join("\n"));
}
function columnHeadingIndex(lines:Line[], legacyTitle?:string){
  const explicit=lines.findIndex(line=>line.columnHeading);
  if(explicit>=0)return explicit;
  const first=lines[0];
  return !legacyTitle && first && !first.taskId && !first.picture && !first.mood && !first.lesson && !first.box && !first.plain && !noteAttachment(first.text) ? 0 : -1;
}
export function notebookColumnHeading(value:string,legacyTitle?:string){
  const lines=readNoteLines(value);
  return lines[columnHeadingIndex(lines,legacyTitle)]?.text ?? legacyTitle ?? "";
}
export function notebookHeadingSelectionId(key:string,value:string,legacyTitle?:string){
  const lines=readNoteLines(value);
  const index=columnHeadingIndex(lines,legacyTitle);
  const text=lines[index]?.text;
  return text?.trim() ? legacyNoteTodoId(key,index) : undefined;
}
export function withNotebookHeading(value:string,title:string,legacyTitle?:string){
  const lines=readNoteLines(value);
  const index=columnHeadingIndex(lines,legacyTitle);
  const heading={...blank(title),columnHeading:true};
  if(index<0)lines.unshift(heading);
  else lines[index]=heading;
  return serializeNoteLines(lines);
}
export function appendNotebookRow(value:string,name:string,legacyTitle?:string,minimumRows=0){
  const lines=readNoteLines(value);
  const titleIndex=columnHeadingIndex(lines,legacyTitle);
  const body=lines.filter((line,index)=>index!==titleIndex && !line.taskId && !line.picture && !line.mood && !line.lesson);
  const empty=body.filter(line=>!line.text && !line.heading).length;
  const needed=Math.max(body.length?0:1,minimumRows-empty);
  for(let i=0;i<needed;i++)lines.push(blank());
  return serializeNoteLines([...lines,{...blank(),heading:name||undefined,resizable:true}]);
}
export function withNotebookLesson(value:string,lesson:NotebookLesson){
  const lines=readNoteLines(value).filter(line=>line.lesson?.date!==lesson.date);
  if(lesson.text.trim())lines.push({...blank(),lesson});
  return serializeNoteLines(lines);
}
export function noteWithTasks(value:string,todos:Todo[],titled=false) {
  const lines=readNoteLines(value).filter((line,index)=>(titled && index===0) || line.text || line.taskId || line.picture || line.heading || line.resizable || line.mood || line.lesson || line.columnHeading);
  const next=prefix+JSON.stringify([...lines,...todos.filter((todo)=>!lines.some((line)=>line.taskId===todo.id)).map((todo)=>({text:todo.title,box:false,taskId:todo.id}))]);
  if(next.length>10000)throw new Error("Die Notiz ist voll.");return next;
}
export default function PlannerNotepad({ value, onChange, onBlur, label, autoFocus=false, compact=false, onStep, noteDate, selectionKey=noteDate, actions, tasks, onTaskOpen, todoPanel, todoMode=false, rows=0, columnHeader, sharedUpload=false, preferences, titled=false, focusTitle=false, beforeText, afterText, onMoveChecklist, lineAdornment, selectionOffset=0 }: { value: string; onChange: (value: string) => void; onBlur: () => unknown; label: string; autoFocus?:boolean; compact?:boolean; onStep?:(direction:number)=>void; noteDate?:string; selectionKey?:string; actions?:React.ReactNode; tasks?:Todo[]; onTaskOpen?:(id:string)=>void; todoPanel?:React.ReactNode; todoMode?:boolean; rows?:number; columnHeader?:{legacyTitle?:string;showHint?:boolean}; sharedUpload?:boolean; preferences?:NotePreferences; titled?:boolean; focusTitle?:boolean; beforeText?:React.ReactNode; afterText?:React.ReactNode; onMoveChecklist?:(ids:string[],target:ChecklistDrop)=>void; lineAdornment?:(line:Line,index:number)=>React.ReactNode; selectionOffset?:number }) {
  const latest = useRef(value); latest.current = value;
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [headingIndex,setHeadingIndex]=useState<number|null>(null);
  const [rowMenu,setRowMenu]=useState<number|null>(null);
  const [selectedRow,setSelectedRow]=useState<number|null>(null);
  const [rowTarget,setRowTarget]=useState<number|null>(null);
  const [menu,setMenu] = useState<number|null>(null);
  const [todoWidth,setTodoWidth]=useState(57);
  const widthRef=useRef(57);
  const split=useRef<HTMLDivElement>(null);
  const textSelection=useRef<NotebookTextRange|null>(null);
  const textDrag=useRef<{pointer:number;x:number;y:number;anchor:NonNullable<ReturnType<typeof notebookTextPoint>>}|null>(null);
  const [selectedBlanks,setSelectedBlanks]=useState<number[]>([]);
  const [selectedBoxes,setSelectedBoxes]=useState<number[]>([]);
  function clearTextSelection(){
    if(!textSelection.current)return;
    textSelection.current=null;
    CSS.highlights?.delete("notebook-text");
    setSelectedBlanks([]);
    setSelectedBoxes([]);
  }
  useEffect(()=>{
    const clearOutside=(event:PointerEvent)=>{
      if(!(event.target instanceof Element) || event.target.closest(".note-selection-toolbar,.color-popup"))return;
      if(!split.current?.contains(event.target))clearTextSelection();
    };
    document.addEventListener("pointerdown",clearOutside,true);
    return ()=>{
      document.removeEventListener("pointerdown",clearOutside,true);
      if(textSelection.current)CSS.highlights?.delete("notebook-text");
    };
  },[]);
  const resize=useRef<{pointer:number;x:number;width:number}|null>(null);
  useEffect(()=>{
    if(!todoPanel)return;
    const restore=()=>{
      const width=Number(localStorage.getItem("lifemap-note-todo-width"));
      if(width>=28 && width<=76)changeTodoWidth(width);
    };
    restore();
    window.addEventListener("lifemap-note-width",restore);
    return ()=>window.removeEventListener("lifemap-note-width",restore);
  },[Boolean(todoPanel)]);
  function changeTodoWidth(width:number){
    const next=Math.round(Math.max(28,Math.min(76,width)));
    widthRef.current=next;
    setTodoWidth(next);
    return next;
  }
  function saveWidth(before:number,next:number){
    if(before===next)return;
    const apply=async(width:number)=>{
      localStorage.setItem("lifemap-note-todo-width",String(width));
      window.dispatchEvent(new Event("lifemap-note-width"));
    };
    void apply(next);
    record({undo:()=>apply(before),redo:()=>apply(next)});
  }
  const dropId=useId();
  const drop=useDroppable({id:`notepad:${dropId}`,disabled:!noteDate,data:{kind:"note-storage",date:noteDate,value,save:async(content:string)=>{onChange(content);if(await onBlur()===false)throw new Error("Notiz konnte nicht gespeichert werden.");}}});
  const formatRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(menu===null)return;
    const dismiss=(e:PointerEvent)=>{if(e.target instanceof Node && !formatRef.current?.contains(e.target))setMenu(null);};
    const escape=(e:KeyboardEvent)=>{if(e.key==="Escape")setMenu(null);};
    document.addEventListener("pointerdown",dismiss,true);document.addEventListener("keydown",escape,true);
    return ()=>{document.removeEventListener("pointerdown",dismiss,true);document.removeEventListener("keydown",escape,true);};
  },[menu]);
  const rowDrag=useRef<AbortController|null>(null);
  useEffect(()=>()=>rowDrag.current?.abort(),[]);
  useEffect(()=>{
    if(selectedRow===null)return;
    const deselect=(event:PointerEvent)=>{
      if(event.target instanceof Element && !event.target.closest(".notebook-row-divider,.notebook-row-context"))
        setSelectedRow(null);
    };
    document.addEventListener("pointerdown",deselect,true);
    return ()=>document.removeEventListener("pointerdown",deselect,true);
  },[selectedRow]);
  const lines=readNoteLines(value);
  const titleIndex=columnHeader ? columnHeadingIndex(lines,columnHeader.legacyTitle) : -1;
  if(todoMode) {
    for(const [index,line] of lines.entries()) {
      if(index!==titleIndex && !(titled && index===0) && !line.plain && !line.taskId && !line.picture && !line.mood && !line.lesson) lines[index]={...line,box:true};
    }
    if(!lines.some((line,index)=>index!==titleIndex && !(titled && index===0) && !line.taskId && !line.picture && !line.mood && !line.lesson && !noteAttachment(line.text) && !line.done)) lines.push(blank("",true));
  }
  if(lines.every((line)=>line.taskId || (todoPanel && line.box)))lines.push(blank());
  if(titled && lines.length===1)lines.push(blank("",todoMode));
  if(columnHeader && !lines.some((line,index)=>index!==titleIndex && !line.taskId && !line.mood && !line.lesson && !line.picture))lines.push(blank("",todoMode));
  const emptyRows=lines.filter((line,index)=>index!==titleIndex && !(titled && index===0) && !line.text && !line.heading && !line.taskId && !line.picture && !line.mood && !line.lesson).length;
  for(let i=emptyRows;i<rows;i++)lines.push(todoMode ? withoutChecklistBox(blank()) : blank());
  const hintIndex = !columnHeader || columnHeader.showHint
    ? lines.findIndex((line,index)=>index!==titleIndex && !line.taskId && !line.picture && !line.mood && !line.lesson && !noteAttachment(line.text))
    : -1;
  function commit(next:Line[]) { const serialized=prefix+JSON.stringify(next.length ? next : [blank("",todoMode)]); if(serialized.length>10000) {setError("Die Notiz ist voll.");return;} setError("");onChange(serialized); }
  function moveRow(from:number,to:number) {
    if(to===from || !lines[to])return;
    const next=[...lines];
    next.splice(to,0,...next.splice(from,1));
    commit(next);setSelectedRow(to);
    requestAnimationFrame(()=>{
      split.current?.querySelector<HTMLElement>(`[data-notebook-row-index="${to}"] .notebook-row-divider`)?.focus({preventScroll:true});
    });
  }
  function deleteRow(index:number) {
    commit(lines.filter((_,i)=>i!==index));
    setRowMenu(null);setSelectedRow(null);
  }
  function beginRowDrag(event:React.PointerEvent<HTMLElement>, index:number, fromCheckbox=false) {
    if(event.button!==0)return;
    if(!fromCheckbox){event.preventDefault();event.stopPropagation();}
    const handle=event.currentTarget;
    const row=handle.closest<HTMLElement>("[data-notebook-row-index]");
    const container=row?.parentElement;
    if(!row || !container)return;
    if(!fromCheckbox){handle.focus({preventScroll:true});setSelectedRow(index);}
    const resizing=!fromCheckbox && ((event.target as Element).closest(".notebook-row-resize") || event.shiftKey);
    const start=event.clientY, height=row.getBoundingClientRect().height, pointer=event.pointerId;
    const nextHeight=(y:number)=>Math.max(26,Math.round(height+y-start));
    rowDrag.current?.abort();
    const controller=new AbortController();
    rowDrag.current=controller;
    const options={signal:controller.signal,capture:true};
    let target=index,moved=false;
    const cancel=()=>{
      controller.abort();rowDrag.current=null;setRowTarget(null);
      row.style.minHeight=lines[index].height ? lines[index].height+"px" : "";
    };
    window.addEventListener("pointermove",move=>{
      if(move.pointerId!==pointer || Math.abs(move.clientY-start)<4)return;
      moved=true;
      if(resizing){row.style.minHeight=nextHeight(move.clientY)+"px";return;}
      const hit=document.elementFromPoint(move.clientX,move.clientY)?.closest<HTMLElement>("[data-notebook-row-index]");
      if(hit?.parentElement!==container){target=index;setRowTarget(null);return;}
      target=Number(hit.dataset.notebookRowIndex);
      if(fromCheckbox && (target===titleIndex || (titled && target===0) || lines[target]?.picture || lines[target]?.taskId))target=index;
      setRowTarget(target===index?null:target);
    },options);
    window.addEventListener("pointerup",up=>{
      if(up.pointerId!==pointer)return;
      cancel();
      if(fromCheckbox && moved){
        const stop=(click:MouseEvent)=>{click.preventDefault();click.stopImmediatePropagation();};
        window.addEventListener("click",stop,{capture:true,once:true});
        setTimeout(()=>window.removeEventListener("click",stop,true),0);
      }
      if(resizing && Math.abs(up.clientY-start)>=4)patch(index,{height:nextHeight(up.clientY)});
      else if(!resizing)moveRow(index,target);
    },options);
    window.addEventListener("pointercancel",cancel,options);
    window.addEventListener("blur",cancel,{signal:controller.signal});
  }
  function startChecklistDrag(event:React.PointerEvent<HTMLDivElement>, row:HTMLElement) {
    const scope=row.closest(".calendar-bottom-notes");
    const id=row.dataset.taskId;
    if(!onMoveChecklist || !scope || !id)return;
    const grouped=row.classList.contains("group-selected");
    if(grouped)event.preventDefault();
    const ids=grouped ? Array.from(scope.querySelectorAll<HTMLElement>("[data-notebook-todo].group-selected[data-task-id]"),
      item=>item.dataset.taskId!) : [id];
    const startX=event.clientX,startY=event.clientY,pointer=event.pointerId;
    rowDrag.current?.abort();
    const drag=new AbortController();
    rowDrag.current=drag;
    let marker:HTMLElement|null=null,moved=false;
    const clear=()=>{marker?.removeAttribute("data-checklist-drop");marker=null;};
    const stop=()=>{clear();drag.abort();rowDrag.current=null;};
    const options={signal:drag.signal,capture:true};
    const locate=(x:number,y:number):ChecklistDrop|null=>{
      clear();
      const hit=document.elementFromPoint(x,y);
      const note=hit?.closest<HTMLElement>("[data-checklist-destination]") ??
        hit?.closest(".notebook-column")?.querySelector<HTMLElement>("[data-checklist-destination]");
      if(!note || !scope.contains(note))return null;
      const key=note.dataset.checklistDestination!;
      if(hit?.closest(".notebook-column-head")){
        marker=note.querySelector(".note-text-column") as HTMLElement|null;
        if(marker)marker.dataset.checklistDrop="before";
        return {key,index:0};
      }
      const destination=hit?.closest<HTMLElement>("[data-notebook-row-index]");
      if(destination && note.contains(destination)) {
        const bounds=destination.getBoundingClientRect();
        const after=y>=bounds.top+bounds.height/2;
        marker=destination;
        marker.dataset.checklistDrop=after?"after":"before";
        return {key,index:Number(destination.dataset.notebookRowIndex)+Number(after)};
      }
      marker=note.querySelector(".note-text-column") as HTMLElement|null;
      if(marker)marker.dataset.checklistDrop="after";
      return {key,index:Number.MAX_SAFE_INTEGER};
    };
    window.addEventListener("pointermove",move=>{
      if(move.pointerId!==pointer || (!moved && Math.hypot(move.clientX-startX,move.clientY-startY)<5))return;
      moved=true;
      move.preventDefault();
      move.stopPropagation();
      window.getSelection()?.removeAllRanges();
      locate(move.clientX,move.clientY);
    },options);
    window.addEventListener("pointerup",up=>{
      if(up.pointerId!==pointer)return;
      const target=moved ? locate(up.clientX,up.clientY) : null;
      stop();
      if(!moved)return;
      up.preventDefault();
      up.stopPropagation();
      const suppress=(click:MouseEvent)=>{click.preventDefault();click.stopImmediatePropagation();};
      window.addEventListener("click",suppress,{once:true,capture:true});
      setTimeout(()=>window.removeEventListener("click",suppress,true),0);
      if(target)onMoveChecklist(ids,target);
    },options);
    window.addEventListener("pointercancel",stop,options);
    window.addEventListener("blur",stop,{signal:drag.signal});
    drag.signal.addEventListener("abort",clear,{once:true});
  }
  function patch(i:number, update:Partial<Line>) { commit(lines.map((l,j)=>i===j?{...l,...update}:l)); }
  function focusLine(index:number,atEnd=false,offset?:number) {
    const source=document.activeElement;
    requestAnimationFrame(()=>{
      if(document.activeElement!==source && (document.activeElement!==document.body || source?.isConnected))return;
      const field=split.current?.querySelector<HTMLElement>(
        `[data-notebook-row-index="${index}"] :is(.rich-note-field,textarea)`,
      );
      if(field && offset!==undefined && !(field instanceof HTMLTextAreaElement)){
        focusNotebookText(field,offset);return;
      }
      field?.focus();
      if(field instanceof HTMLTextAreaElement){
        const position=offset ?? (atEnd?field.value.length:0);
        field.setSelectionRange(position,position);
      }
      else if(field){
        const caret=document.createRange();
        caret.selectNodeContents(field);caret.collapse(!atEnd);
        const selection=window.getSelection();
        selection?.removeAllRanges();selection?.addRange(caret);
      }
    });
  }
  function editableRange(selection:NotebookTextRange){
    const rows=new Set(Array.from(split.current?.querySelectorAll<HTMLElement>("[data-notebook-row-index] .rich-note-field") ?? [])
      .filter(field=>selection.range.intersectsNode(field))
      .map(field=>Number(field.closest<HTMLElement>("[data-notebook-row-index]")?.dataset.notebookRowIndex)));
    rows.add(selection.start.row);
    rows.add(selection.end.row);
    return rows;
  }
  function includesBox(selection:NotebookTextRange,index:number){
    return !!lines[index]?.box && (index!==selection.start.row || selection.from===0) &&
      (index!==selection.end.row || !selection.end.beforeBox);
  }
  function noteRuns(line:Line) {
    return line.runs ?? [{text:line.text,size:line.size,bold:line.bold,italic:line.italic,color:line.color}];
  }
  function showTextSelection(selection:NotebookTextRange,applyNative=false){
    textSelection.current=selection;
    const rows=editableRange(selection);
    CSS.highlights?.set("notebook-text",new Highlight(selection.range));
    setSelectedBlanks([...rows].filter(index=>!lines[index].text));
    setSelectedBoxes([...rows].filter(index=>includesBox(selection,index)));
    if(applyNative)requestAnimationFrame(()=>{
      if(textSelection.current!==selection || !selection.start.field.isConnected)return;
      if(selection.start.beforeBox)selection.start.field.focus({preventScroll:true});
      window.getSelection()?.removeAllRanges();
      window.getSelection()?.addRange(selection.range);
    });
  }
  function replaceTextSelection(text:string,incoming?:Line[]){
    const selection=textSelection.current;
    if(!selection)return;
    const {start,end,from,to}=selection;
    const first=lines[start.row],last=lines[end.row];
    const before=sliceNoteRuns(noteRuns(first),0,from);
    const after=sliceNoteRuns(noteRuns(last),to,last.text.length);
    const chunks=text.split(/\r?\n/);
    const template=first.text.length && from>0 || first.heading || !includesBox(selection,start.row) ? first : last;
    const replacement:Line[]=chunks.map((chunk,index)=>{
      const current=index===0 && includesBox(selection,start.row) && (start.row===end.row || includesBox(selection,end.row))
        ? withoutChecklistBox(template) : index===0?template:blank("",template.box);
      const runs=[...(index===0?before:[]),...(chunk?[{text:chunk}]:[]),...(index===chunks.length-1?after:[])];
      return {...current,text:runs.map(run=>run.text).join(""),runs,done:false};
    });
    if(incoming){
      replacement.splice(0,replacement.length,
        ...(before.length ? [{...first,text:before.map(run=>run.text).join(""),runs:before}] : []),
        ...incoming,
        ...(after.length || (last.box && !includesBox(selection,end.row))
          ? [{...(includesBox(selection,end.row)?withoutChecklistBox(last):last),text:after.map(run=>run.text).join(""),runs:after}] : []));
    }
    const selected=editableRange(selection);
    commit(lines.flatMap((line,index)=>index===start.row ? replacement : selected.has(index)?[]:[line]));
    clearTextSelection();
    window.getSelection()?.removeAllRanges();
    if(incoming)focusLine(start.row+replacement.length-1,true);
    else focusLine(start.row+replacement.length-1,false,(chunks.length===1 ? from : 0)+(chunks.at(-1)?.length ?? 0));
  }
  function formatTextSelection(command:string,value?:string,size?:number){
    const selection=textSelection.current;
    if(!selection)return;
    const rows=editableRange(selection);
    const font=(Object.keys(noteFontCss) as NoteFont[]).find(key=>noteFontCss[key]===value);
    const toggle=command==="bold" || command==="italic" || command==="underline" ? command : null;
    const isSet=Boolean(toggle && sliceNoteRuns(noteRuns(lines[selection.start.row]),selection.from,selection.from+1)[0]?.[toggle]);
    const style=toggle?{[toggle]:!isSet}:size?{size}:font?{font}:command==="foreColor"?{color:value}:null;
    if(!style)return;
    commit(lines.map((line,index)=>{
      if(!rows.has(index))return line;
      const from=index===selection.start.row?selection.from:0;
      const to=index===selection.end.row?selection.to:line.text.length;
      const runs=noteRuns(line);
      return {...line,runs:[...sliceNoteRuns(runs,0,from),...sliceNoteRuns(runs,from,to).map(run=>({...run,...style})),
        ...sliceNoteRuns(runs,to,line.text.length)]};
    }));
    clearTextSelection();
    window.getSelection()?.removeAllRanges();
  }
  function copyTextSelection(clipboard:DataTransfer,selection:NotebookTextRange) {
    const selected=[...editableRange(selection)].sort((a,b)=>a-b).map(index=>{
      const line=lines[index];
      const from=index===selection.start.row ? selection.from : 0;
      const to=index===selection.end.row ? selection.to : line.text.length;
      const box=includesBox(selection,index);
      return {...blank(line.text.slice(from,to),box),done:box && line.done,flag:box ? line.flag : undefined,
        runs:sliceNoteRuns(noteRuns(line),from,to)};
    });
    if(selected.some(line=>line.box))copyNotebookLines(clipboard,selected);
    else clipboard.setData("text/plain",selected.map(line=>line.text).join("\n"));
  }
  function removeBox(index:number){
    patch(index,withoutChecklistBox(lines[index]));
    focusLine(index);
  }
  function handleWritingKey(event:React.KeyboardEvent, index:number, start:number, end:number) {
    const line=lines[index];
    if(event.nativeEvent.isComposing)return;
    const takeOver=()=>{event.preventDefault();event.stopPropagation();};
    if(event.ctrlKey && !event.altKey && !event.shiftKey && event.key.toLowerCase()==="x" && start===end && window.getSelection()?.isCollapsed!==false){
      takeOver();
      const box=addChecklistBoxAtCaret(line,start);
      if(box){
        commit([...lines.slice(0,index),...box.rows,...lines.slice(index+1)]);
        focusLine(index+box.checkboxIndex,false,box.caret);
      }
      return;
    }
    if(event.ctrlKey || event.metaKey || event.altKey || event.shiftKey)return;
    if(event.key==="Enter"){
      takeOver();
      commit(todoMode || line.box ? finishChecklistLine(lines,index,start,end) : splitNotebookLine(lines,index,start,end));
      focusLine(index+1);
      return;
    }
    if(start!==end)return;
    const atStart=start===0;
    const atEnd=end===line.text.length;
    if(line.box && atStart && (event.key==="Backspace" || (event.key==="Delete" && !line.text))){
      takeOver();removeBox(index);
      return;
    }
    const fieldAt=(row:number)=>split.current?.querySelector(
      `[data-notebook-row-index="${row}"] :is(.rich-note-field,textarea)`
    );
    const editableRows=Array.from(split.current?.querySelectorAll<HTMLElement>("[data-notebook-row-index] :is(.rich-note-field,textarea)") ?? [])
      .map(field=>Number(field.closest<HTMLElement>("[data-notebook-row-index]")?.dataset.notebookRowIndex));
    const visibleIndex=editableRows.indexOf(index);
    const previous=editableRows[visibleIndex-1],next=editableRows[visibleIndex+1];
    const backward=event.key==="Backspace" && atStart;
    const forward=event.key==="Delete" && atEnd;
    if(backward || forward){
      const firstIndex=backward?previous:index;
      const secondIndex=backward?index:next;
      const first=lines[firstIndex],second=lines[secondIndex];
      if(!first || !second || !fieldAt(firstIndex) || !fieldAt(secondIndex) ||
        second.heading || second.resizable || second.height)return;
      takeOver();
      const merged={
        ...first,
        ...(!first.text && !first.box && second.box ? {box:true,plain:undefined,flag:second.flag,done:second.done} : {}),
        text:first.text+second.text,
        runs:[...noteRuns(first),...noteRuns(second)],
      };
      if(lines.slice(firstIndex+1,secondIndex).some(row=>!row.done || !todoMode))return;
      commit(lines.flatMap((row,position)=>position===firstIndex?[merged]:position===secondIndex?[]:[row]));
      focusLine(firstIndex,false,first.text.length);
      return;
    }
    const neighbor=event.key==="ArrowLeft" && atStart ? previous : event.key==="ArrowRight" && atEnd ? next : undefined;
    if(neighbor!==undefined && fieldAt(neighbor)){
      takeOver();
      focusLine(neighbor,neighbor<index);
    }
  }
  function handleCheckboxKey(event:React.KeyboardEvent, index:number){
    if(!["Backspace","Delete"].includes(event.key))return;
    event.preventDefault();event.stopPropagation();
    removeBox(index);
  }
  function moveBoxUp(event:React.KeyboardEvent,index:number){
    if(!["Backspace","Delete"].includes(event.key))return;
    event.preventDefault();event.stopPropagation();
    const previous=lines[index-1];
    if(!previous || index-1===titleIndex || (titled && index===1))return;
    if(!previous.box && !previous.text && !previous.picture && !previous.taskId &&
      !previous.heading && !previous.mood && !previous.lesson && !previous.resizable && !previous.height){
      deleteRow(index-1);
    }else{
      const next=[...lines];
      [next[index-1],next[index]]=[next[index],next[index-1]];
      commit(next);
    }
    requestAnimationFrame(()=>split.current?.querySelector<HTMLElement>(
      `[data-notebook-row-index="${index-1}"] .note-before-checkbox`)?.focus());
  }
  async function upload(files: File[]) {
    if (!files.length) return;
    setBusy(true); setError("");
    try {
      const form = new FormData(); form.set("parentId", ""); files.forEach((file) => form.append("files", file));
      const response = await fetch("/api/storage", { method: "POST", body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      const links:Line[] = result.added.map((id: string) => {
        const item = result.items.find((entry: { id: string }) => entry.id === id);
        const name = item?.name || "Datei";
        return isNotePicture(name)
          ? { ...blank(), picture:{id,name} }
          : blank(`[${name}](/api/storage?file=${encodeURIComponent(id)})`);
      });
      commit([...readNoteLines(latest.current), ...links]);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  useEffect(()=>{
    if(!sharedUpload || !noteDate)return;
    const receive=(event:Event)=>{
      const detail=(event as CustomEvent<{key:string;files:File[]}>).detail;
      if(detail.key===noteDate)void upload(detail.files);
    };
    window.addEventListener("lifemap-notebook-upload",receive);
    return ()=>window.removeEventListener("lifemap-notebook-upload",receive);
  });
  const renderLineBody=(line:Line,i:number)=>{
        if(line.mood || line.lesson)return null;
        const attachment = noteAttachment(line.text);
        const picture = line.picture ?? (attachment?.image ? {name:attachment.name,id:attachment.id} : undefined);
        if(picture)return <NotebookPicture key={`${picture.id}:${i}`} picture={picture}
          onChange={next=>patch(i,{text:"",box:false,picture:next})}
          onRemove={()=>commit(lines.filter((_,index)=>index!==i))}/>;
        if(attachment)return <a className="notebook-file-link" key={i}
          href={`/api/storage?file=${encodeURIComponent(attachment.id)}`} target="_blank" rel="noreferrer">{attachment.name}</a>;
        if(!columnHeader && titled && i===0){
          const title=<input key={i} className="notebook-title" aria-label="Notiztitel" placeholder="Titel" maxLength={150} value={line.text} onBlur={onBlur}
          ref={focusTitle?(element)=>{if(element && !element.dataset.titleReady){element.dataset.titleReady="true";element.focus();element.select();}}:undefined}
          onChange={(event)=>patch(0,{text:event.target.value})} onKeyDown={(event)=>{
            if(event.key==="Enter" && !event.nativeEvent.isComposing){
              event.preventDefault();
              event.currentTarget.closest(".note-text-column")?.querySelector<HTMLElement>(".rich-note-field")?.focus();
            }
          }}/>;
          return title;
        }
        if(line.taskId && tasks && onTaskOpen){
          const todo=tasks.find((item)=>item.id===line.taskId && item.tags.includes("stored") && noteDate && item.tags.includes(parkedNoteTag(noteDate)));
          return todo ? <div key={todo.id} data-note-task={todo.id}><PeriodTask todo={todo} compact onOpen={onTaskOpen}/></div> : null;
        }
        if(todoMode && line.done && !line.taskId)return null;
        if(preferences && !line.taskId && (!line.box || !todoPanel)) {
          const content=<RichNoteLine text={line.text}
            runs={line.runs || ((line.size || line.bold || line.italic || line.color) ? [{text:line.text,size:line.size,bold:line.bold,italic:line.italic,color:line.color}] : undefined)}
            label={`${label}, Zeile ${i+1}`} preferences={preferences} autoFocus={autoFocus && i===0} compact={compact}
            placeholder={lineAdornment?"":line.box?"To-do hinzufügen …":!line.plain && i===hintIndex?"Notiz schreiben …":""}
            onMakeTodos={!lineAdornment && !line.box ? (start,end)=>{
              const runs=line.runs ?? [{text:line.text}];
              const fragment=(from:number,to:number,box=false):Line=>({...blank(line.text.slice(from,to),box),runs:sliceNoteRuns(runs,from,to)});
              const selectedLines:Line[]=[];
              let offset=start;
              for(const text of line.text.slice(start,end).split("\n")){
                if(text.trim())selectedLines.push(fragment(offset,offset+text.length,true));
                offset+=text.length+1;
              }
              if(!selectedLines.length)return;
              const next=[...lines];
              next.splice(i,1,...(start?[{...fragment(0,start),heading:line.heading}]:[]),...selectedLines,
                ...(end<line.text.length?[fragment(end,line.text.length)]:[]));
              commit(next);
            } : undefined}
            todoFlag={line.flag} onFormatTextRange={formatTextSelection}
            canFlagTextRange={()=>!textSelection.current || [...editableRange(textSelection.current)].every(index=>lines[index].box || !lines[index].text)}
            onTodoFlag={line.box ? flag=>{
              if(!textSelection.current){patch(i,{flag:line.flag===flag?undefined:flag});return;}
              const rows=editableRange(textSelection.current);
              commit(lines.map((item,index)=>item.box && rows.has(index)?{...item,flag}:item));
            } : undefined}
            onChange={(text,runs)=>patch(i,{text,runs})} onBlur={onBlur} onFiles={lineAdornment?undefined:(files)=>void upload(files)}
            onKeyDown={(event,start,end)=>{handleWritingKey(event,i,start,end);}}/>;
          if(!line.box)return content;
          return <div className="note-line" data-note-flag={line.flag}>
            <input className="note-before-checkbox" aria-label={`Vor dem Kästchen in Zeile ${i+1}`}
              tabIndex={-1} value="" onChange={()=>{}} onKeyDown={event=>moveBoxUp(event,i)}/>
            <input type="checkbox" aria-label={`Zeile ${i+1} abhaken`} checked={!!line.done}
              onPointerDown={onMoveChecklist ? undefined : event=>beginRowDrag(event,i,true)}
              onChange={event=>{patch(i,{done:event.target.checked});if(todoMode)void onBlur();}}
              onKeyDown={event=>handleCheckboxKey(event,i)}/>
            {content}
          </div>;
        }
        const legacyId=todoPanel && noteDate && line.box ? legacyNoteTodoId(noteDate,i) : undefined;
        if(legacyId && noteDate)return <LegacyTodoLine key={i} id={legacyId} line={line} noteDate={noteDate} index={i}
          onToggle={()=>patch(i,{done:!line.done})}
          onMove={(from)=>{
            if(from===i || !lines[from]?.box)return;
            const next=[...lines];
            next.splice(i,0,...next.splice(from,1));
            commit(next);
          }}/>;
        return <div className="note-line" key={i} onContextMenu={(e)=>{e.preventDefault();e.stopPropagation();setMenu(menu===i?null:i);}}>
        {line.box && <input type="checkbox" aria-label={`Zeile ${i+1} abhaken`} checked={!!line.done} onChange={(e)=>{patch(i,{done:e.target.checked});if(todoMode)void onBlur();}} onKeyDown={event=>handleCheckboxKey(event,i)}/>}
        <textarea autoFocus={autoFocus && i===0} rows={1} aria-label={`${label}, Zeile ${i+1}`} value={line.text} placeholder={!line.text && (i===0 || todoPanel || todoMode) ? (line.box?"To-do hinzufügen …":!line.plain && i===hintIndex?"Notiz schreiben …":"") : ""} onBlur={onBlur}
          style={{fontSize:line.size||(compact?11:14),fontWeight:line.bold?700:400,fontStyle:line.italic?"italic":"normal",color:line.color,textDecoration:line.done?"line-through":"none"}}
          onChange={(e)=>patch(i,{text:e.target.value})} onKeyDown={event=>handleWritingKey(event,i,event.currentTarget.selectionStart,event.currentTarget.selectionEnd)} onPaste={(e)=>{if(e.clipboardData.files.length){e.preventDefault();void upload(Array.from(e.clipboardData.files));return;} const text=e.clipboardData.getData("text");if(!/\r?\n/.test(text))return;e.preventDefault();const el=e.currentTarget;const pasted=text.split(/\r?\n/);commit([...lines.slice(0,i),{...line,text:line.text.slice(0,el.selectionStart)+pasted[0]},...pasted.slice(1).map((t,j)=>blank(t+(j===pasted.length-2?line.text.slice(el.selectionEnd):""),line.box)),...lines.slice(i+1)]);}} />
        {menu===i && <div ref={formatRef} className="note-format selection-toolbar" aria-label="Zeile formatieren">
          <label>Größe <select value={line.size||14} onChange={(e)=>patch(i,{size:Number(e.target.value)})}>{[12,14,16,20,24,30].map((n)=><option key={n}>{n}</option>)}</select></label>
          <button type="button" aria-pressed={!!line.bold} onClick={()=>patch(i,{bold:!line.bold})}>Fett</button>
          <button type="button" aria-pressed={!!line.italic} onClick={()=>patch(i,{italic:!line.italic})}>Kursiv</button>
          <ColorSwatches name="planner-notepad-0" label="Textfarbe" rememberCustom value={line.color||"#28392f"} onChange={event=>{
            patch(i,{color:event.target.value});
            void onBlur();
          }}/>
          <button type="button" onClick={()=>line.box?removeBox(i):patch(i,{box:true,plain:undefined,done:false})}>{line.box?"Kästchen entfernen":"Kästchen einfügen"}</button>
          <button type="button" onClick={()=>setMenu(null)}>Schließen</button>
        </div>}
      </div>;
  };
  const renderLine=(line:Line,index:number)=>{
    if(line.mood || line.lesson || index===titleIndex)return null;
    const editableHeading=!lineAdornment && (!titled || !!columnHeader || index!==0) && !line.taskId && !line.picture && !noteAttachment(line.text);
    const selectableLine=selectionKey && !line.taskId && (!todoMode || !line.done) &&
      (line.box || line.text || line.picture || line.heading || line.plain);
    return <div className="notebook-text-row" key={index} style={{minHeight:line.height}}
      data-text-selected-empty={selectedBlanks.includes(index) || undefined}
      data-text-selected-box={selectedBoxes.includes(index) || undefined}
      data-notebook-row-index={index} data-row-selected={selectedRow===index || undefined}
      data-row-target={rowTarget===index || undefined} data-notebook-todo={line.box || undefined} data-added-row={line.resizable || line.heading || line.height ? true : undefined} data-strong={line.moodStrong}
      data-task-id={selectableLine ? legacyNoteTodoId(selectionKey,index+selectionOffset) : undefined} onContextMenuCapture={event=>{
      if(!editableHeading || headingIndex===index || event.currentTarget.classList.contains("group-selected") || (event.target as Element).closest("button,label,select,[type=checkbox]"))return;
      const target=event.target;
      const hasSelection=target instanceof HTMLTextAreaElement
        ? target.selectionStart!==target.selectionEnd : !window.getSelection()?.isCollapsed;
      if(hasSelection && !(target as Element).closest(".notebook-row-divider"))return;
      event.preventDefault();event.stopPropagation();setSelectedRow(index);setRowMenu(index);
    }}>
      {rowMenu===index && <div className="notebook-row-context selection-toolbar" role="menu" onPointerLeave={()=>setRowMenu(null)}>
        <button type="button" onClick={()=>{setRowMenu(null);setHeadingIndex(index);}}>Überschrift bearbeiten</button>
        <button type="button" onClick={()=>deleteRow(index)}>Zeile löschen</button>
      </div>}
      {line.heading && <button className="notebook-row-heading" type="button" onClick={()=>setHeadingIndex(index)}>{line.heading}</button>}
      {headingIndex===index && <NotebookAddRow initialName={line.heading || ""} onClose={()=>setHeadingIndex(null)}
        onSave={name=>{patch(index,{heading:name || undefined,resizable:true});setHeadingIndex(null);}}/>}
      {lineAdornment?.(line,index)}
      {renderLineBody(line,index)}
      {columnHeader && editableHeading && (line.resizable || line.heading || line.height) && <div className="notebook-row-divider" role="separator" tabIndex={0}
        aria-label={`Zeile ${index+1} auswählen oder verschieben`} aria-orientation="horizontal"
        onFocus={()=>setSelectedRow(index)}
        onKeyDown={event=>{
          if(["Delete","Backspace"].includes(event.key)){
            event.preventDefault();event.stopPropagation();deleteRow(index);return;
          }
          if(event.key==="Escape"){event.stopPropagation();setSelectedRow(null);event.currentTarget.blur();return;}
          if(event.key!=="ArrowUp" && event.key!=="ArrowDown")return;
          event.preventDefault();event.stopPropagation();
          const direction=event.key==="ArrowUp"?-1:1;
          if(event.ctrlKey || event.metaKey){
            const visible=Array.from(event.currentTarget.parentElement?.parentElement?.querySelectorAll<HTMLElement>(":scope > [data-notebook-row-index]") ?? [])
              .filter(row=>row.getBoundingClientRect().height>0).map(row=>Number(row.dataset.notebookRowIndex));
            const target=visible[visible.indexOf(index)+direction];
            if(target!==undefined)moveRow(index,target);
          } else patch(index,{height:Math.max(26,(line.height||34)+direction*8)});
        }}
        onPointerDown={event=>beginRowDrag(event,index)}>
        <span className="notebook-row-resize" title="Zeilenhöhe ändern" aria-hidden="true" />
      </div>}
    </div>;
  };
  return <div className={`planner-notepad ${compact?"compact-notepad":""}`}
    data-checklist-destination={onMoveChecklist ? noteDate : undefined}
    onPointerDownCapture={event=>{
      if((event.target as Element).closest(".planner-notepad")!==event.currentTarget)return;
      if((event.target as Element).closest(".note-selection-toolbar,.color-popup"))return;
      if(event.button!==0)return;
      clearTextSelection();
      textDrag.current=null;
      if(event.currentTarget.closest(".area-selection-mode"))return;
      const target=event.target as Element;
      const row=target.closest<HTMLElement>("[data-notebook-todo][data-task-id]");
      if(onMoveChecklist && row && (row.classList.contains("group-selected") || target.matches("[type=checkbox]"))){
        startChecklistDrag(event,row);
        return;
      }
      if(event.pointerType!=="mouse")return;
      const anchor=notebookTextPoint(event.target,event.clientX,event.clientY);
      if(anchor && event.currentTarget.contains(anchor.field))textDrag.current={pointer:event.pointerId,x:event.clientX,y:event.clientY,anchor};
    }}
    onPointerMove={event=>{
      const drag=textDrag.current;
      if(!drag || drag.pointer!==event.pointerId || !event.buttons ||
        Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<4)return;
      const focus=notebookTextPoint(document.elementFromPoint(event.clientX,event.clientY),event.clientX,event.clientY);
      if(!focus || !event.currentTarget.contains(focus.field))return;
      const next=notebookTextRange(drag.anchor,focus);
      if(next)showTextSelection(next);
      else clearTextSelection();
    }}
    onPointerUpCapture={event=>{
      const drag=textDrag.current;
      if(drag?.pointer!==event.pointerId)return;
      textDrag.current=null;
      if(Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<4){clearTextSelection();return;}
      const focus=notebookTextPoint(document.elementFromPoint(event.clientX,event.clientY),event.clientX,event.clientY);
      const selection=focus && event.currentTarget.contains(focus.field)?notebookTextRange(drag.anchor,focus):textSelection.current;
      if(!selection){clearTextSelection();return;}
      event.preventDefault();
      showTextSelection(selection,true);
    }}
    onPointerCancel={()=>{textDrag.current=null;clearTextSelection();}}
    onKeyDownCapture={event=>{
      if(!textSelection.current || event.nativeEvent.isComposing ||
        (event.target as Element).closest(".note-selection-toolbar,.color-popup"))return;
      if(event.key==="Escape" || (event.key.startsWith("Arrow") && !event.shiftKey)){
        const {start,end,from,to}=textSelection.current;
        const before=event.key==="ArrowLeft" || event.key==="ArrowUp";
        clearTextSelection();
        focusNotebookText(before?start.field:end.field,before?from:to);
        event.preventDefault();event.stopPropagation();
        return;
      }
      if(event.ctrlKey || event.metaKey || event.altKey)return;
      if(event.key==="Backspace" || event.key==="Delete" || event.key==="Enter" || event.key.length===1){
        event.preventDefault();event.stopPropagation();
        replaceTextSelection(event.key==="Enter"?"\n":event.key.length===1?event.key:"");
      }
    }}
    onCopyCapture={event=>{
      if(!textSelection.current)return;
      copyTextSelection(event.clipboardData,textSelection.current);
      event.preventDefault();event.stopPropagation();
    }}
    onCutCapture={event=>{
      if(!textSelection.current)return;
      copyTextSelection(event.clipboardData,textSelection.current);
      event.preventDefault();event.stopPropagation();
      replaceTextSelection("");
    }}
    onPasteCapture={event=>{
    const incoming=copiedNotebookLines && event.clipboardData.getData(notebookClipboardType)===copiedNotebookLines.token
      ? copiedNotebookLines.lines.map(line=>({...line,columnHeading:undefined,box:(!line.plain && todoMode) || line.box})) : undefined;
    if(textSelection.current && !event.clipboardData.files.length){
      event.preventDefault();event.stopPropagation();
      replaceTextSelection(event.clipboardData.getData("text/plain"),incoming);return;
    }
    if(!incoming)return;
    const source=(event.target as Element).closest<HTMLElement>("[data-notebook-row-index]");
    const row=source ? Number(source.dataset.notebookRowIndex) : -1;
    const insertAt=row>=0 ? row + (lines[row]?.text || lines[row]?.picture ? 1 : 0) : lines.length;
    const emptyRow=row>=0 && !lines[row]?.text && !lines[row]?.heading && !lines[row]?.taskId && !lines[row]?.picture;
    const next=[...lines.slice(0,insertAt),...incoming,...lines.slice(insertAt+Number(emptyRow))];
    event.preventDefault();
    event.stopPropagation();
    commit(next);
    focusLine(insertAt+incoming.length-1,true);
    if(serializeNoteLines(next).length<=10000)void onBlur();
  }} onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) e.preventDefault(); }} onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); void upload(Array.from(e.dataTransfer.files)); } }}>
    <div className="notepad-content">
    <div ref={(element)=>{split.current=element;drop.setNodeRef(element);}} className={`note-checklist ${drop.isOver ? "storage-over" : ""} ${todoPanel?"note-split":""}`} aria-label={label}
      style={todoPanel?{"--note-todo-width":`${todoWidth}%`} as React.CSSProperties:undefined}>
      {onStep && <div className="note-period-arrows"><button type="button" aria-label="Vorherige Notiz" onClick={()=>onStep(-1)}><ChevronLeft size={15}/></button><button type="button" aria-label="Nächste Notiz" onClick={()=>onStep(1)}><ChevronRight size={15}/></button></div>}
      {todoPanel ? <>
        <div className="note-text-column" onClick={(event)=>{
          if(event.target!==event.currentTarget)return;
          const fields=event.currentTarget.querySelectorAll<HTMLElement>(".rich-note-field");
          const field=fields[fields.length-1];
          if(!field)return;
          field.focus();
          const range=document.createRange();
          range.selectNodeContents(field);range.collapse(false);
          const selection=window.getSelection();
          selection?.removeAllRanges();selection?.addRange(range);
        }}>{lines.map((line,index)=>!line.box || line.taskId ? renderLine(line,index) : null)}</div>
        <div className="note-splitter" tabIndex={0} role="separator" aria-label="Breite der To-do-Liste" aria-orientation="vertical" aria-valuemin={28} aria-valuemax={76} aria-valuenow={todoWidth}
          onPointerDown={(event)=>{
            if(event.button!==0)return;
            event.preventDefault();
            resize.current={pointer:event.pointerId,x:event.clientX,width:todoWidth};
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event)=>{
            const drag=resize.current,width=split.current?.clientWidth;
            if(drag?.pointer===event.pointerId && width)changeTodoWidth(drag.width+(drag.x-event.clientX)*100/width);
          }}
          onLostPointerCapture={()=>{
            if(resize.current)saveWidth(resize.current.width,widthRef.current);
            resize.current=null;
          }}
          onKeyDown={(event)=>{
            if(!["ArrowLeft","ArrowRight"].includes(event.key))return;
            event.preventDefault();
            const next=changeTodoWidth(todoWidth+(event.key==="ArrowLeft"?3:-3));
            saveWidth(todoWidth,next);
          }}/>
        <section className="note-todo-column">
          {todoPanel}
          {lines.map((line,index)=>line.box && !line.taskId && (line.text || line.done) ? renderLine(line,index) : null)}
        </section>
      </> : <div className="note-text-column" onClick={(event)=>{
        if(event.target!==event.currentTarget)return;
        const last=Array.from(event.currentTarget.querySelectorAll<HTMLElement>(".rich-note-field,textarea,input.notebook-title")).at(-1);
        last?.focus();
    }}>{beforeText}{lines.map(renderLine)}{afterText}</div>}
      {lines.map(({mood})=>mood && <div className="notebook-mood-entry" key={mood.date}>
        <span aria-hidden="true" style={{backgroundColor:moodPresentation(mood).color}}/>
        <time dateTime={mood.date}>{mood.date.split("-").reverse().join(".")}</time>
        <strong>{moodPresentation(mood).label}</strong>
        {mood.reason && <span className="notebook-mood-reason">{mood.reason}</span>}
        <button type="button" aria-label="Stimmung löschen"
          onClick={()=>{commit(lines.filter(line=>line.mood?.date!==mood.date));void onBlur();}}>×</button>
      </div>)}

    </div>
    </div>
    {(actions || (!compact && !sharedUpload)) && <div className="note-actions">
      {!compact && !sharedUpload && <label className="note-upload"><Paperclip size={14} /> Datei oder Bild anhängen<input aria-label="Datei oder Bild anhängen" type="file" multiple onChange={(e) => { void upload(Array.from(e.target.files || [])); e.target.value = ""; }} /></label>}
      {actions}
    </div>}
    {busy && <p role="status">Wird gespeichert …</p>}{error && <p role="alert">{error}</p>}
  </div>;
}
