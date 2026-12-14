"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type MouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, BookOpen, ChevronLeft, ChevronRight, GripVertical, MoreHorizontal, Plus, Search, Settings2, Trash2, X } from "lucide-react";
import { addDays, dateKey, journalDayHeading, parseDate } from "@/lib/dates";
import { periodRange, stepCalendarPeriod, type BrowsePeriod } from "@/lib/calendar-interactions";
import { moodPresentation, type NotebookLesson, type NotebookMood } from "@/lib/notebook-layout";
import type { NotePreferences } from "@/lib/note-todos";
import PlannerNotepad, { legacyNoteTodoId, readNoteLines, serializeNoteLines, withoutNotebookLines, type RegisterNotebookSelection } from "./planner-notepad";
import { useAutosaveText } from "./use-autosave-text";
import ColorSwatches from "./color-swatches";
import { builtInJournalStickers, decisionSticker, learningsSticker, journalFieldKey, journalFreeLineKey, journalFieldsFor, journalFutureFieldsFor, journalHeftKey, journalLayoutKey, journalMoodKey, journalPageKey, journalPageSections, journalPlacedKey, journalSectionCatalog, journalStickerKey, readJournalLayout, readJournalMoodEntry, readPlacedStickers, type JournalField, type JournalSectionSticker } from "@/lib/journal-layout";
import RichNoteLine, { type NoteRun } from "./rich-note-line";
import { validNoteRuns } from "@/lib/note-format";
import NotebookMoodPicker, { journalMoodFace } from "./notebook-mood";
import MoodTracker from "./mood-tracker";
import { CalendarOverview } from "./calendar-overview";
import { usePreviewHover } from "./use-preview-hover";
import { useAnchoredCalendarPanel } from "./use-anchored-calendar-panel";
import type { CalendarPointer } from "@/lib/calendar-interactions";
import type { CalendarConnection, CalendarEvent, Todo } from "@/lib/types";
import { usePeriodPreviewScroll } from "./use-period-preview-scroll";
import { record } from "@/lib/client-history";
import { journalHiddenKey } from "@/lib/journal-layout";
import { describeJournalMood, journalMoodReasonLimit, moodPointText, moodPointStrong, updateJournalMood, type JournalMoodPoint, type JournalMoodPoints } from "@/lib/journal-layout";

type Bookmark = { id:string; date:string; title:string; color?:string };
const stickerColors=["#f5da85","#f4b7ad","#c9e1bb","#b7d9f5","#d9c4ec"];
const blankSurface=(target:Element)=>target.matches(".notebook-journal,.journal-header,.journal-body,.journal-page,.journal-stickers,.journal-results");

const dateLabel = (date:string) => parseDate(date).toLocaleDateString("de-DE");
const stickerDragType="application/x-lifemap-journal-sticker";
const isBuiltIn=(field:JournalField)=>builtInJournalStickers.some(sticker=>sticker.id===field.id);

function JournalEditor({value,date,preferences,save,dateControls,mood,sections,swipeDays,registerSelection}: {
  value:string;date:string;preferences:NotePreferences;dateControls:ReactNode;save:(text:string)=>Promise<void>;
  mood:ReactNode;sections:ReactNode;swipeDays:boolean;registerSelection?:RegisterNotebookSelection;
}) {
  const heading=journalDayHeading(date,dateKey(new Date()));
  const {text,setText,flush,error}=useAutosaveText(value,save,`lifemap-journal-draft:${date}`);
  const selectionKey=journalPageKey(date);
  useEffect(()=>{
    registerSelection?.(selectionKey,async ids=>{
      const after=withoutNotebookLines(text,selectionKey,ids);
      setText(after);
      if(!await flush()){setText(text);throw new Error("Die Auswahl konnte nicht gelöscht werden.");}
      return {before:text,after};
    });
    return ()=>registerSelection?.(selectionKey,null);
  });
  return <div className="journal-writing" data-journal-day-swipe={swipeDays || undefined} onClick={event=>{
    const target=event.target as Element;
    if(target.closest("input,textarea,button,a,[contenteditable],[role=menu]"))return;
    const field=Array.from(event.currentTarget.querySelectorAll<HTMLElement>(".rich-note-field")).at(-1);
    if(!field)return;
    field.focus();
    const caret=document.createRange();
    caret.selectNodeContents(field);
    caret.collapse(false);
    const selection=window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(caret);
  }}>
    <PlannerNotepad value={text} onChange={setText} onBlur={flush} selectionKey={selectionKey} preferences={{...preferences,size:preferences.size+3}}
      label={`Tagebuch am ${dateLabel(date)}`} compact beforeText={<>
        <div className="journal-date-heading-row">
          <h2 className="journal-date-heading">{heading.weekday}{heading.context && <>
            {" "}<span className="journal-week-context">{heading.relative && "– "}{heading.context}</span>
          </>}</h2>
          {dateControls}
        </div>
        {mood}
      </>} afterText={sections}/>
    {error && <p role="alert">{error}</p>}
  </div>;
}

function orderedIndex(rows:JournalMoodPoint[],index:number) {
  const strong=moodPointStrong(rows[index]);
  return rows.filter((item,position)=>moodPointStrong(item)===strong ? position<index : !strong).length;
}

function JournalMoodRow({date,value,stored,save,registerSelection,preferences}:{
  date:string;value?:NotebookMood;stored?:string;save:(text:string)=>Promise<void>;registerSelection?:RegisterNotebookSelection;preferences:NotePreferences;
}) {
  const {text,setText,flush,error}=useAutosaveText(stored ?? JSON.stringify(value ?? null),save,`lifemap-journal-mood-draft:${date}`);
  const current=readJournalMoodEntry(date,text);
  const mood=current?.score===null?undefined:current;
  const presentation=mood && moodPresentation(mood);
  const Face=journalMoodFace(mood?.score);
  const block=useRef<HTMLDivElement>(null);
  const [pickerOpen,setPickerOpen]=useState(false);
  const [limit,setLimit]=useState(false);
  const closeTimer=useRef<number|undefined>(undefined);
  const showPicker=()=>{window.clearTimeout(closeTimer.current);setPickerOpen(true);};
  const hidePicker=()=>{
    window.clearTimeout(closeTimer.current);
    closeTimer.current=window.setTimeout(()=>setPickerOpen(false),300);
  };
  useEffect(()=>()=>window.clearTimeout(closeTimer.current),[]);
  const selectionKey=journalMoodKey(date);
  const pointId=(side:keyof JournalMoodPoints,index:number)=>legacyNoteTodoId(selectionKey,side==="pro"?index:index+100);
  const points=current?.points ?? {pro:[],contra:[]};
  useEffect(()=>{
    registerSelection?.(selectionKey,async ids=>{
      const after=updateJournalMood(date,text,{
        reason:ids.includes(legacyNoteTodoId(selectionKey,200)) ? "" : current?.reason,
        conclusion:ids.includes(legacyNoteTodoId(selectionKey,201)) ? "" : current?.conclusion,
        points:{
          pro:points.pro.filter((_,index)=>!ids.includes(pointId("pro",index))),
          contra:points.contra.filter((_,index)=>!ids.includes(pointId("contra",index))),
        },
      });
      setText(after);
      if(!await flush()){setText(text);throw new Error("Die Stimmungspunkte konnten nicht gelöscht werden.");}
      return {before:text,after};
    });
    return ()=>registerSelection?.(selectionKey,null);
  });
  const saveScore=(score:number|null)=>{
    setText(previous=>updateJournalMood(date,previous,{score}));
    void flush();
    window.clearTimeout(closeTimer.current);
    setPickerOpen(false);
    if(score!==null)requestAnimationFrame(()=>{
      block.current?.querySelector<HTMLElement>('.journal-mood-list[data-side="pro"] .rich-note-field')?.focus({preventScroll:true});
    });
  };
  const changePoints=(next:JournalMoodPoints)=>{
    const updated=updateJournalMood(date,text,{points:next});
    const entry=readJournalMoodEntry(date,updated);
    if(!entry || describeJournalMood(entry).length>journalMoodReasonLimit){setLimit(true);return false;}
    setLimit(false);
    setText(updated);
    return true;
  };
  return <div ref={block} className="journal-mood-row" data-rated={!!mood} data-picker-open={pickerOpen || undefined}
    style={{"--mood-color":presentation?.color} as React.CSSProperties}
    onPointerLeave={hidePicker}>
    <div className="journal-mood-head" onPointerEnter={showPicker} onPointerLeave={hidePicker}>
      <button className="journal-mood-indicator" type="button" title={presentation?.label ?? "Stimmung wählen"}
        aria-label={presentation?.label ?? "Stimmung wählen"} aria-expanded={pickerOpen}
        onFocus={showPicker} onClick={showPicker} onKeyDown={event=>{
          if(mood && ["Backspace","Delete"].includes(event.key)){
            event.preventDefault();event.stopPropagation();saveScore(null);
          }
        }}>
        <Face className={mood ? "journal-colored-face" : undefined} size={15} aria-hidden="true"/>
        {mood && <span className="journal-mood-score">{mood.score}</span>}
      </button>
      <NotebookMoodPicker value={mood} onScore={saveScore}/>
    </div>
    {current?.reason && <textarea data-task-id={legacyNoteTodoId(selectionKey,200)} className="journal-mood-legacy" rows={1} aria-label="Bisherige Stimmungsnotiz"
      value={current.reason} onChange={event=>{
        const updated=updateJournalMood(date,text,{reason:event.target.value});
        const entry=readJournalMoodEntry(date,updated);
        if(!entry || describeJournalMood(entry).length<=journalMoodReasonLimit)setText(updated);
      }} onBlur={()=>void flush()}/>}

    {mood && <>
      <div className="journal-mood-points">
        {(["pro","contra"] as const).map(side=>{
          const rows=points[side];
          const toggle=(index:number)=>{
            const point=rows[index];
            if(point===undefined)return;
            const source=typeof point==="string"?{text:point}:point;
            const next=[...rows];
            next[index]={...source,strong:source.strong ? undefined : true};
            if(!changePoints({...points,[side]:next}))return;
            const destination=orderedIndex(next,index);
            requestAnimationFrame(()=>block.current?.querySelector<HTMLButtonElement>('[data-mood-toggle="'+side+':'+destination+'"]')?.focus({preventScroll:true}));
          };
          const value=serializeNoteLines(rows.map(point=>({
            text:moodPointText(point),box:false,moodStrong:moodPointStrong(point) || undefined,
            runs:typeof point==="string"?undefined:point.runs,
          })));
          return <div key={side} className="journal-mood-list" data-side={side}>
            <PlannerNotepad value={value} label={side==="pro"?"Positive Punkte":"Negative Punkte"} preferences={preferences}
              compact sharedUpload selectionKey={selectionKey} selectionOffset={side==="pro"?0:100} onBlur={()=>void flush()}
              onChange={next=>changePoints({...points,[side]:readNoteLines(next).map(line=>
                line.moodStrong || line.runs?.some(run=>Object.keys(run).length>1)
                  ? {text:line.text,strong:line.moodStrong,runs:line.runs} : line.text)})}
              lineAdornment={(line,index)=><button type="button" className="journal-mood-impact"
                data-mood-toggle={side+":"+index} aria-label={(side==="pro"?"Positiven":"Negativen")+" Punkt "+(index+1)+" stärker gewichten"}
                aria-pressed={!!line.moodStrong && !!line.text.trim()} disabled={!line.text.trim()} onClick={()=>toggle(index)}>
                <span className="journal-mood-dot" aria-hidden="true"/>
              </button>}/>
          </div>;
        })}
      </div>
      <div className="journal-section-line" data-assigned data-task-id={current?.conclusion ? legacyNoteTodoId(selectionKey,201) : undefined}>
        <JournalInlineField title="Fazit" assigned preferences={preferences} text={current?.conclusion ?? ""}
          runs={current?.conclusionRuns} onChange={(value,runs)=>{
            const updated=updateJournalMood(date,text,{conclusion:value,conclusionRuns:runs});
            const entry=readJournalMoodEntry(date,updated);
            const tooLong=!!entry && describeJournalMood(entry).length>journalMoodReasonLimit;
            setLimit(tooLong);
            if(!tooLong)setText(updated);
          }} onBlur={()=>void flush()}/>
      </div>
    </>}
    {(error || limit) && <span role="alert">{error || "Die Stimmungseinträge sind zu lang."}</span>}
  </div>;
}

function journalFieldContent(value:string) {
  const rows=readNoteLines(value);
  return {text:rows.map(row=>row.text).join("\n"),runs:rows.length===1 ? rows[0].runs : undefined};
}

function journalFieldValue(text:string,runs:NoteRun[]) {
  const format=validNoteRuns(runs,text);
  return format ? serializeNoteLines([{text,box:false,runs:format}]) : text;
}

function JournalFieldEditor({field,value,noteKey,onSave,preferences}:{
  field:JournalField;value:string;noteKey:string;onSave:(key:string,value:string)=>Promise<void>;preferences:NotePreferences;
}) {
  const {text,setText,flush,error}=useAutosaveText(value,text=>onSave(noteKey,text),`lifemap-${noteKey}-draft`);
  const content=journalFieldContent(text);
  const decision=field.id===decisionSticker.id;
  return <div className="journal-section-field" data-section-id={field.id} data-written={!!content.text.trim()}>
    <strong>{field.title}</strong>
    <RichNoteLine {...content} label={field.title} preferences={preferences}
      placeholder={decision?"Was entscheide ich? Welche Optionen habe ich? Warum entscheide ich mich so?":""}
      maxLength={10000} onChange={(value,runs)=>setText(journalFieldValue(value,runs))} onBlur={flush}/>
    {error && <span role="alert">{error}</span>}
  </div>;
}

function JournalInlineField({title,assigned,text,runs,preferences,onChange,onBlur,onFocus}:{
  title:string;assigned:boolean;text:string;runs?:NoteRun[];preferences:NotePreferences;
  onChange:(text:string,runs:NoteRun[])=>void;onBlur:()=>void;onFocus?:()=>void;
}) {
  const prefix=useRef<HTMLButtonElement>(null);
  const editor=useRef<HTMLDivElement>(null);
  const [width,setWidth]=useState(0);
  useEffect(()=>{
    const button=prefix.current;
    if(!button)return;
    const measure=()=>setWidth(button.offsetWidth+6);
    measure();
    const observer=new ResizeObserver(measure);
    observer.observe(button);
    return ()=>observer.disconnect();
  },[]);
  return <>
    <button ref={prefix} className="journal-section-prefix" type="button" title={title}
      onMouseDown={event=>event.preventDefault()}
      onClick={()=>editor.current?.querySelector<HTMLElement>(".rich-note-field")?.focus({preventScroll:true})}>
      {title.replace(/[:\s]+$/,"")}:
    </button>
    <div ref={editor} style={{textIndent:assigned?width:undefined}}>
      <RichNoteLine text={text} runs={runs} label={title} preferences={preferences} placeholder="" maxLength={10000}
        onFocus={onFocus} onChange={onChange} onBlur={onBlur}/>
    </div>
  </>;
}

function JournalSectionLine({field,date,notes,onSave,onRemove,lessons,registerSelection,preferences}:{
  field:JournalField;date:string;notes:Record<string,string>;onSave:(key:string,value:string)=>Promise<void>;onRemove:()=>void;lessons:string[];
  registerSelection?:RegisterNotebookSelection;preferences:NotePreferences;
}) {
  const sectionKey=journalFieldKey(date,field.id);
  const freeKey=journalFreeLineKey(date,field.id);
  const section=useAutosaveText(notes[sectionKey]||notes[freeKey]||"",async text=>{
    await onSave(sectionKey,text);
    if(notes[freeKey])await onSave(freeKey,"");
  },`lifemap-${sectionKey}-draft`);
  useEffect(()=>{
    registerSelection?.(sectionKey,async()=>{
      const before=section.text;
      section.setText("");
      if(!await section.flush()){section.setText(before);throw new Error("Der Abschnitt konnte nicht geleert werden.");}
      return {before,after:""};
    });
    return ()=>registerSelection?.(sectionKey,null);
  });
  const [chosen,setChosen]=useState(false);
  const [menu,setMenu]=useState<{x:number;y:number}|null>(null);
  const editor=useRef<HTMLDivElement>(null);
  const focusEditor=()=>editor.current?.querySelector<HTMLElement>(".rich-note-field")?.focus({preventScroll:true});
  const content=journalFieldContent(section.text);
  const menuRef=useRef<HTMLDivElement>(null);
  const closeMenu=()=>{setMenu(null);focusEditor();};
  const assigned=chosen || !!content.text || !!lessons.length;
  useLayoutEffect(()=>{
    const element=menuRef.current;
    if(!menu || !element)return;
    const {width,height}=element.getBoundingClientRect();
    element.style.left=`${Math.max(4,Math.min(menu.x,innerWidth-width-4))}px`;
    element.style.top=`${Math.max(4,Math.min(menu.y,innerHeight-height-4))}px`;
    element.querySelector("button")?.focus({preventScroll:true});
    const dismiss=(event:PointerEvent)=>{
      if(event.target instanceof Node && !element.contains(event.target))setMenu(null);
    };
    document.addEventListener("pointerdown",dismiss,true);
    return ()=>document.removeEventListener("pointerdown",dismiss,true);
  },[menu]);
  return <div ref={editor} className="journal-section-line" data-section-id={field.id}
    data-task-id={section.text?legacyNoteTodoId(sectionKey,0):undefined}
    data-assigned={assigned}
    onContextMenu={event=>{
      if(event.currentTarget.classList.contains("group-selected"))return;
      event.preventDefault();event.stopPropagation();
      const rect=event.currentTarget.getBoundingClientRect();
      setMenu({x:event.clientX || rect.left,y:event.clientY || rect.bottom});
    }}>
    <JournalInlineField title={field.title} assigned={assigned} {...content} preferences={preferences}
      onFocus={()=>setChosen(true)} onChange={(value,runs)=>section.setText(journalFieldValue(value,runs))}
      onBlur={()=>{void section.flush();setChosen(false);}}/>
    {menu && createPortal(<div ref={menuRef} className="journal-section-menu" onClick={event=>event.stopPropagation()}
      onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setMenu(null);}}
      onKeyDown={event=>{
        if(event.key==="Escape"){event.stopPropagation();closeMenu();}
      }}><div role="menu">
        <button type="button" role="menuitem" onClick={()=>{setMenu(null);onRemove();}}><Trash2 size={14}/>Abschnitt löschen</button>
        <button type="button" data-close hidden onClick={closeMenu}/>
      </div></div>,document.body)}
    {lessons.map((text,index)=><p className="journal-day-lesson" key={index}>{text}</p>)}
    {section.error && <span role="alert">{section.error}</span>}
  </div>;
}

function JournalLayoutEditor({fields,onChange,onSave,onSticker,available,busy}:{
  fields:JournalField[];onChange:(fields:JournalField[])=>void;
  onSave:(scope:"day"|"future")=>void;onSticker:(field:JournalField)=>void;available:JournalField[];busy:boolean;
}) {
  const dragged=useRef<string|null>(null);
  const [drop,setDrop]=useState<string|null>(null);
  function move(id:string,index:number) {
    const field=fields.find(field=>field.id===id);
    if(!field)return;
    const next=fields.filter(field=>field.id!==id);
    next.splice(index,0,field);
    onChange(next);
  }
  return <section className="journal-layout-preview" aria-label="Vorschau für das Seitenlayout">
    <h3>Seitenlayout</h3>
    <div className="journal-layout-fixed"><strong>Titel</strong><span>Stimmung</span><span>Eintrag</span></div>
    {fields.map((field,index)=><div key={field.id} className="journal-layout-field" data-drop={drop===field.id}
      onDragOver={event=>{if(dragged.current && dragged.current!==field.id){event.preventDefault();setDrop(field.id);}}}
      onDrop={event=>{event.preventDefault();if(dragged.current)move(dragged.current,index);setDrop(null);dragged.current=null;}}>
      <div className="journal-layout-field-header">
        <span className="journal-field-grip" title="Feld ziehen" draggable onDragStart={event=>{
          dragged.current=field.id;event.dataTransfer.effectAllowed="move";event.dataTransfer.setData("text/plain",field.id);
        }} onDragEnd={()=>{dragged.current=null;setDrop(null);}}><GripVertical size={16}/></span>
        <input aria-label={`Name für Feld ${index+1}`} value={field.title} maxLength={80} placeholder="Feldname"
          onChange={event=>onChange(fields.map(item=>item.id===field.id ? {...item,title:event.target.value} : item))}/>
        <button type="button" aria-label="Feld nach oben" disabled={index===0} onClick={()=>move(field.id,index-1)}><ArrowUp size={14}/></button>
        <button type="button" aria-label="Feld nach unten" disabled={index===fields.length-1} onClick={()=>move(field.id,index+1)}><ArrowDown size={14}/></button>
        <button type="button" aria-label="Feld entfernen" onClick={()=>onChange(fields.filter(item=>item.id!==field.id))}><Trash2 size={14}/></button>
      </div>
      <button className="secondary-button" type="button" disabled={!field.title.trim()}
        onClick={()=>onSticker(field)}>Als Sticker speichern</button>
      <div className="journal-layout-field-paper" aria-hidden="true"/>
    </div>)}
    <button className="secondary-button" type="button" disabled={fields.length>=30}
      onClick={()=>onChange([...fields,{id:crypto.randomUUID(),title:""}])}><Plus size={15}/> Feld hinzufügen</button>
    {!!available.length && <select aria-label="Sticker zum Seitenlayout hinzufügen" value="" disabled={fields.length>=30}
      onChange={event=>{
        const sticker=available.find(item=>item.id===event.target.value);
        if(sticker)onChange([...fields,{id:sticker.id,title:sticker.title}]);
      }}>
      <option value="" disabled>Vorhandenen Sticker hinzufügen</option>
      {available.map(sticker=><option key={sticker.id} value={sticker.id}>{sticker.title}</option>)}
    </select>}
    <div className="journal-layout-fixed"><span>Learnings</span><span>Decision-Making Journal</span></div>
    <div className="journal-layout-actions">
      <button className="secondary-button" type="button" disabled={busy} onClick={()=>onSave("day")}>Nur für diesen Tag</button>
      <button className="primary-button" type="button" disabled={busy} onClick={()=>onSave("future")}>Ab diesem Tag</button>
    </div>
  </section>;
}

export default function NotebookJournal({date,notes,moods,lessons,preferences,todos,events,connections,onDate,onCalendarPeriod,onClose,onSave,embedded=false,startInMood=false,calendarMoods,onToggleCalendarMoods,initialHeft,onOpenHeft,registerSelection}:{
  embedded?:boolean;
  startInMood?:boolean;
  calendarMoods?:boolean;
  onToggleCalendarMoods?:()=>void;
  initialHeft?:string|null;
  onOpenHeft?:(id:string)=>void;
  registerSelection?:RegisterNotebookSelection;
  date:string;notes:Record<string,string>;moods:Record<string,NotebookMood>;lessons:NotebookLesson[];
  todos:Todo[];events:CalendarEvent[];connections:CalendarConnection[];
  preferences:NotePreferences;onDate:(date:string)=>void;onClose:()=>void;
  onCalendarPeriod:(date:string,view:"week"|"month"|"year")=>void;
  onSave:(key:string,value:string)=>Promise<void>;
}) {
  const [query,setQuery]=useState("");
  const [section,setSection]=useState<"page"|"week"|"month"|"moods">(startInMood?"moods":"page");
  const [openHeft,setOpenHeft]=useState<string|null>(initialHeft ?? null);
  const [stickerField,setStickerField]=useState<JournalField|null>(null);
  const [layoutDraft,setLayoutDraft]=useState<JournalField[]|null>(null);
  const [savingLayout,setSavingLayout]=useState(false);
  useEffect(()=>setLayoutDraft(null),[date]);
  const [preview,setPreview]=useState<BrowsePeriod|null>(null);
  const [previewAnchor,setPreviewAnchor]=useState(date);
  const [yearPosition,setYearPosition]=useState<CalendarPointer|null>(null);
  const yearPanel=useAnchoredCalendarPanel(preview==="year" ? yearPosition : null);
  const previewHover=usePreviewHover(()=>setPreview(null));
  const dateStrip=useRef<HTMLDivElement>(null);
  const [arrowPositions,setArrowPositions]=useState<{rects:DOMRect[];frameHeight?:number}|null>(null);
  const [arrowsReturning,setArrowsReturning]=useState(false);
  const arrowLeaveTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const cancelArrowLeave=()=>clearTimeout(arrowLeaveTimer.current);
  useEffect(()=>()=>clearTimeout(arrowLeaveTimer.current),[]);
  const today=date===dateKey(new Date());
  const pinnedArrows=embedded && section==="page" && !today && !arrowsReturning ? arrowPositions : null;
  useLayoutEffect(()=>{
    if(!arrowPositions || pinnedArrows)return;
    cancelArrowLeave();
    if(embedded && section==="page" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches){
      dateStrip.current?.querySelectorAll<HTMLButtonElement>(".journal-date-arrow").forEach((arrow,index)=>{
        const rect=arrow.getBoundingClientRect();
        const position=arrowPositions.rects[index];
        if(!position)return;
        const top=arrowPositions.frameHeight===undefined ? position.top : window.innerHeight-arrowPositions.frameHeight+position.top;
        const transform=`translate(${position.left-rect.left}px,${top-rect.top}px)`;
        arrow.animate([{transform},{transform:"none"}],{duration:220,easing:"ease-out"});
      });
    }
    setArrowPositions(null);
    setArrowsReturning(false);
  },[arrowPositions,pinnedArrows,section,embedded]);
  const rememberArrows=()=>{
    if(!embedded || section!=="page" || arrowPositions)return;
    const arrows=dateStrip.current?.querySelectorAll(".journal-date-arrow");
    if(arrows?.length)setArrowPositions({
      rects:Array.from(arrows,arrow=>arrow.getBoundingClientRect()),
      frameHeight:document.documentElement.classList.contains("lifemap-notes-frame") ? window.innerHeight : undefined,
    });
  };
  const previewScroll=usePeriodPreviewScroll(direction=>{
    if(preview)setPreviewAnchor(anchor=>stepCalendarPeriod(anchor,preview,direction));
  });
  const yearPreviewRef=useCallback((element:HTMLDivElement|null)=>{
    yearPanel.current=element;
    const cleanup=previewScroll(element);
    return ()=>{yearPanel.current=null;cleanup?.();};
  },[yearPanel,previewScroll]);
  const showPreview=(period:BrowsePeriod,element:HTMLElement)=>{
    if(period==="year"){
      const rect=element.getBoundingClientRect();
      setYearPosition({x:rect.right,y:rect.top});
    }
    if(preview!==period)setPreviewAnchor(date);
    setPreview(period);
  };
  const [bookmark,setBookmark]=useState<string|null>(null);
  const [bookmarkColor,setBookmarkColor]=useState(stickerColors[0]);
  const [menu,setMenu]=useState<string|null>(null);
  const [error,setError]=useState("");
  const [rename,setRename]=useState<string|null>(null);
  const [docked,setDocked]=useState(false);
  const [position,setPosition]=useState<{x:number;y:number;width:number;height:number}|null>(null);
  const drag=useRef<AbortController|null>(null);
  const dragging=useRef(false);
  const stickerForm=useRef<HTMLFormElement>(null);
  const skipBlankClick=useRef(false);
  const journal=useRef<HTMLElement>(null);
  const inlineMenu=useRef<HTMLDetailsElement>(null);
  const closeInlineMenu=()=>{if(inlineMenu.current)inlineMenu.current.open=false;};
  useEffect(()=>{
    if(!embedded)return;
    const dismiss=(event:PointerEvent)=>{
      if(event.target instanceof Element && !inlineMenu.current?.contains(event.target) && !event.target.closest(".color-popup"))
        closeInlineMenu();
    };
    document.addEventListener("pointerdown",dismiss,true);
    return ()=>document.removeEventListener("pointerdown",dismiss,true);
  },[embedded]);
  const clickTimer=useRef<number|undefined>(undefined);
  useEffect(()=>{
    if(embedded)return;
    const calendarPointer=(event:PointerEvent)=>{
      if(!dragging.current && event.target instanceof Element && event.target.closest(".calendar-workspace"))setDocked(true);
    };
    document.addEventListener("pointerdown",calendarPointer,true);
    return ()=>{
      document.removeEventListener("pointerdown",calendarPointer,true);
      window.clearTimeout(clickTimer.current);
      drag.current?.abort();
    };
  },[embedded]);
  useEffect(()=>{
    if(bookmark===null)return;
    const dismiss=(event:PointerEvent)=>{
      const target=event.target;
      if(!(target instanceof Element) || stickerForm.current?.contains(target) || target.closest(".color-popup"))return;
      skipBlankClick.current=Boolean(journal.current?.contains(target) && blankSurface(target));
      setBookmark(null);
    };
    document.addEventListener("pointerdown",dismiss,true);
    return ()=>document.removeEventListener("pointerdown",dismiss,true);
  },[bookmark===null]);
  function beginDrag(event:ReactPointerEvent<HTMLElement>){
    if(embedded || event.button!==0 || (event.target as Element).closest("button,input,label") || !journal.current)return;
    event.preventDefault();
    const rect=journal.current.getBoundingClientRect();
    const offsetX=event.clientX-rect.left, offsetY=event.clientY-rect.top, pointer=event.pointerId;
    const startX=event.clientX,startY=event.clientY;
    drag.current?.abort();
    const controller=new AbortController();
    drag.current=controller;
    dragging.current=true;
    const options={signal:controller.signal,capture:true};
    let moved=false;
    const finish=()=>{
      controller.abort();
      dragging.current=false;
      if(moved)window.setTimeout(()=>{skipBlankClick.current=false;},0);
    };
    window.addEventListener("pointermove",move=>{
      if(move.pointerId!==pointer || Math.hypot(move.clientX-startX,move.clientY-startY)<4)return;
      moved=true;
      skipBlankClick.current=true;
      setPosition({
        x:Math.round(Math.min(Math.max(0,innerWidth-rect.width),Math.max(0,move.clientX-offsetX))),
        y:Math.round(Math.min(Math.max(0,innerHeight-rect.height),Math.max(0,move.clientY-offsetY))),
        width:rect.width,height:rect.height,
      });
    },options);
    window.addEventListener("pointerup",finish,options);
    window.addEventListener("pointercancel",finish,options);
    window.addEventListener("blur",finish,options);
  }
  const bookmarks=useMemo(()=>{
    try {
      const list=JSON.parse(notes["journal-bookmarks"]||"[]");
      return (Array.isArray(list)?list.filter(item=>item && typeof item.id==="string" && typeof item.title==="string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(item.date) && periodRange(item.date)):[]) as Bookmark[];
    } catch {return [];}
  },[notes]);
  const sectionStickers=useMemo(()=>journalSectionCatalog(notes),[notes]);
  const activeHeft=sectionStickers.find(item=>item.id===openHeft);
  const placedStickers=readPlacedStickers(notes[journalPlacedKey(date)]);
  const hiddenSections=readPlacedStickers(notes[journalHiddenKey(date)]);
  const pages=useMemo(()=>Object.entries(notes).flatMap(([key,content])=>{
    if(!content || !/^(?:journal:|journal-field:|journal-heft:|journal-line:|journal-mood:)/.test(key))return [];
    const date=key.match(/\d{4}-\d{2}-\d{2}$/)?.[0];
    const text=key.startsWith("journal:")
      ? readNoteLines(content).flatMap(line=>[line.heading,line.text]).filter(Boolean).join(" ").trim()
      : key.startsWith("journal-mood:") && date ? describeJournalMood(readJournalMoodEntry(date,content) ?? {date,score:null,reason:""}).trim() : journalFieldContent(content).text.trim();
    return text?[{key,date,text}]:[];
  }),[notes]);
  const search=query.trim().toLocaleLowerCase("de");
  const entries=search?pages.filter(page=>page.text.toLocaleLowerCase("de").includes(search)).slice(0,100):[];
  const selected=parseDate(date);
  const fields=journalFieldsFor(notes,date).filter(field=>!isBuiltIn(field));
  const pageFields=journalPageSections(notes,date,sectionStickers);
  const summary=section==="week" || section==="month" ? periodRange(`${section}:${date}`) : null;
  const choose=(next:string)=>{onDate(next);setSection("page");setPreview(null);setQuery("");setLayoutDraft(null);setOpenHeft(null);closeInlineMenu();};
  const report=(err:Error)=>setError(err.message);
  const focusField=(id:string)=>window.setTimeout(()=>{
    journal.current?.querySelector<HTMLElement>(`[data-section-id="${id}"] .rich-note-field`)?.focus();
  },80);
  async function placeSticker(sticker:JournalSectionSticker) {
    choose(date);
    if(pageFields.some(field=>field.id===sticker.id)){focusField(sticker.id);return;}
    try {
      if(!placedStickers.includes(sticker.id))await onSave(journalPlacedKey(date),JSON.stringify([...placedStickers,sticker.id]));
      if(hiddenSections.includes(sticker.id))await onSave(journalHiddenKey(date),JSON.stringify(hiddenSections.filter(id=>id!==sticker.id)));
      focusField(sticker.id);
    }catch(error){report(error as Error);}
  }
  async function hideSection(id:string) {
    const key=journalHiddenKey(date);
    const before=notes[key] || "[]";
    const after=JSON.stringify([...hiddenSections,id]);
    try{
      await onSave(key,after);
      record({undo:()=>onSave(key,before),redo:()=>onSave(key,after)});
    }catch(error){report(error as Error);}
  }
  function addDefault(field:JournalField) {
    const key=journalLayoutKey(date);
    const previous=readJournalLayout(notes[key]);
    const add=(list:JournalField[])=>list.some(item=>item.id===field.id)?list:[...list,{id:field.id,title:field.title}];
    void onSave(key,JSON.stringify({future:add(journalFutureFieldsFor(notes,date)),...(previous.day && {day:add(previous.day)})}))
      .then(()=>{choose(date);focusField(field.id);}).catch(report);
  }
  async function saveLayout(scope:"day"|"future") {
    if(!layoutDraft || savingLayout)return;
    const key=journalLayoutKey(date);
    const previous=readJournalLayout(notes[key]);
    const next=layoutDraft.map(field=>({...field,title:field.title.trim()})).filter(field=>field.title);
    setSavingLayout(true);
    try {
      const missing=next.filter(field=>!sectionStickers.some(sticker=>sticker.id===field.id));
      if(missing.length)await onSave(journalStickerKey,JSON.stringify([
        ...sectionStickers.filter(sticker=>!isBuiltIn(sticker)),...missing.map(field=>({...field,color:stickerColors[0]})),
      ]));
      await onSave(key,JSON.stringify(scope==="day"?{...previous,day:next}:{future:next}));
      setLayoutDraft(null);
    } catch(err) {setError((err as Error).message);}
    finally {setSavingLayout(false);}
  }
  const stepDate=(direction:number)=>{
    if(section==="week" || section==="month"){
      const next=parseDate(summary!.start);
      if(section==="month")next.setMonth(next.getMonth()+direction,1);
      else next.setDate(next.getDate()+7*direction);
      onDate(dateKey(next));setPreview(null);
    }else choose(dateKey(addDays(selected,direction)));
  };
  function singleClick(event:MouseEvent<HTMLButtonElement>, action:()=>void) {
    window.clearTimeout(clickTimer.current);
    if(event.detail===0)action();
    if(event.detail===1)clickTimer.current=window.setTimeout(action,250);
  }
  const enterCalendar=(view:"week"|"month"|"year")=>{
    setPreview(null);setDocked(true);onCalendarPeriod(date,view);
  };
  const saveBookmarks=(next:Bookmark[])=>void onSave("journal-bookmarks",JSON.stringify(next)).catch(err=>setError(err.message));
  const shown=preview ? periodRange(`${preview}:${previewAnchor}`) : null;
  const dateArrow=(direction:-1|1,position?:DOMRect)=>{
    const Icon=direction===-1?ArrowLeft:ArrowRight;
    return <button key={direction} type="button" className="journal-date-arrow"
      aria-label={direction===-1?"Vorheriger Tag":"Nächster Tag"}
      aria-hidden={!position && !!pinnedArrows || undefined}
      data-arrow-pinned={position ? true : undefined}
      style={position ? {left:position.left-(pinnedArrows?.rects[0].left ?? 0),width:position.width,height:position.height}
        : pinnedArrows ? {visibility:"hidden"} : undefined}
      onClick={()=>{cancelArrowLeave();rememberArrows();stepDate(direction);}}><Icon size={19}/></button>;
  };
  const datePreview=shown && <div ref={preview==="year" ? yearPreviewRef : previewScroll} className="journal-date-grid"
    data-period={preview} {...previewHover}>
    <strong className="date-preview-label">{preview==="year"?shown.start.slice(0,4):preview==="month"?
      parseDate(shown.start).toLocaleDateString("de-DE",{month:"long",year:"numeric"}):`${dateLabel(shown.start)} – ${dateLabel(shown.end)}`}</strong>
    <CalendarOverview period={preview+":"+previewAnchor} todos={todos} events={events} connections={connections}
      onPick={choose} onNavigatePeriod={({anchor})=>{setPreview("month");setPreviewAnchor(anchor);}}/>
  </div>;
  const dateControls=<div ref={dateStrip} className="journal-date" {...previewHover}>
              {dateArrow(-1)}
              {(["week","month","year"] as const).map((period,index)=>
                <button key={period} type="button"
                  aria-label={`${period==="week"?"Wochen":period==="month"?"Monats":"Jahres"}kalender öffnen`}
                  onMouseEnter={event=>showPreview(period,event.currentTarget)} onFocus={event=>showPreview(period,event.currentTarget)}
                  onClick={()=>enterCalendar(period)}>{index===0?selected.getDate()+".":index===1?selected.toLocaleDateString("de-DE",{month:"long"}):selected.getFullYear()}</button>)}
              {dateArrow(1)}
              {preview==="year" && datePreview ? createPortal(datePreview,document.body) : datePreview}
            </div>;
  const viewButtons=<div className="journal-view-buttons" aria-label="Tagebuchansicht">
    {(["page","week","month"] as const).map((value,index)=><button type="button" key={value}
      aria-pressed={section===value && !search && !activeHeft} onClick={()=>{setSection(value);setQuery("");setLayoutDraft(null);setOpenHeft(null);closeInlineMenu();}}>
      {["Tag","Woche","Monat"][index]}
    </button>)}
  </div>;
  const searchField=<label className="journal-search"><Search size={15}/><input placeholder="Tagebuch durchsuchen"
    aria-label="Tagebuch durchsuchen" value={query} onChange={event=>setQuery(event.target.value)}
    onKeyDown={event=>{if(embedded && event.key==="Enter")closeInlineMenu();}}/></label>;
  const layout=()=>{
    setQuery("");setSection("page");setOpenHeft(null);setLayoutDraft(layoutDraft ? null : fields);closeInlineMenu();
  };
  const startSticker=(field?:JournalField)=>{
    setStickerField(field ?? null);
    setBookmark(field?.title.trim() ?? "");
    setBookmarkColor(sectionStickers.find(item=>item.id===field?.id)?.color ?? stickerColors[0]);
  };
  const saveSectionSticker=(sticker:JournalSectionSticker)=>onSave(journalStickerKey,JSON.stringify([
    ...sectionStickers.filter(item=>!isBuiltIn(item) && item.id!==sticker.id),sticker,
  ]));
  const openSticker=(item:JournalSectionSticker)=>{
    if(embedded && onOpenHeft){onOpenHeft(item.id);return;}
    setOpenHeft(item.id);setLayoutDraft(null);setQuery("");setSection("page");setPreview(null);closeInlineMenu();
  };
  const stickers=<aside className="journal-stickers" aria-label="Markiersticker">
          {activeHeft ? <button type="button" onClick={()=>{
            const parent=sectionStickers.find(item=>item.id===activeHeft.parent);
            if(parent)openSticker(parent);else choose(date);
          }}><ChevronLeft size={14}/>{activeHeft.parent?"Zum Heft":"Tagebuch"}</button> : <>
            <button type="button" onClick={()=>{setSection("moods");setLayoutDraft(null);setQuery("");closeInlineMenu();}}>Moodtracker</button>
          </>}
          {sectionStickers.filter(item=>item.parent===activeHeft?.id).map(item=><div key={item.id} className="journal-sticker">
            <button type="button" className="journal-section-sticker" draggable style={{backgroundColor:item.color,color:"#26342b"}}
              onClick={()=>openSticker(item)}
              onDragStart={event=>{event.dataTransfer.setData(stickerDragType,item.id);event.dataTransfer.effectAllowed="copy";}}
              onContextMenu={event=>{event.preventDefault();setMenu(current=>current===item.id?null:item.id);}}>{item.title}</button>
            {menu===item.id && <div className="journal-sticker-actions" role="menu">
              <button type="button" role="menuitem" onClick={()=>placeSticker(item)}>Heute einfügen</button>
              {!isBuiltIn(item) && <button type="button" role="menuitem" onClick={()=>addDefault(item)}>Als Standardabschnitt</button>}
              {!isBuiltIn(item) && <button type="button" role="menuitem" onClick={()=>startSticker(item)}>Sticker bearbeiten</button>}
            </div>}
          </div>)}
          {!activeHeft && bookmarks.map(item=><div key={item.id} className="journal-sticker journal-day-sticker">
            {rename===item.id ? <input autoFocus aria-label="Stickertitel ändern" defaultValue={item.title} placeholder={dateLabel(item.date)} maxLength={80}
              onFocus={event=>event.currentTarget.select()}
              onBlur={event=>{
                const title=event.target.value.trim();
                if(title!==item.title)saveBookmarks(bookmarks.map(other=>other.id===item.id ? {...other,title} : other));
                setRename(null);
              }}
              onKeyDown={event=>{
                if(event.key==="Enter" && !event.nativeEvent.isComposing){event.preventDefault();event.currentTarget.blur();}
                if(event.key==="Escape"){event.stopPropagation();setRename(null);}
              }}/> :
              <button type="button" style={item.color && /^#[0-9a-f]{6}$/i.test(item.color)?{backgroundColor:item.color,color:"#26342b"}:undefined}
                onClick={event=>singleClick(event,()=>choose(item.date))}
                onDoubleClick={()=>{window.clearTimeout(clickTimer.current);setRename(item.id);}}
                onContextMenu={event=>{event.preventDefault();setMenu(item.id);}}>{item.title||dateLabel(item.date)}</button>}
            {menu===item.id && <button type="button" role="menuitem" onClick={()=>saveBookmarks(bookmarks.filter(other=>other.id!==item.id))}>Sticker löschen</button>}
          </div>)}
          {bookmark===null?<button type="button" aria-label="Markiersticker hinzufügen" onClick={()=>startSticker()}><Plus size={16}/></button>:
            <form ref={stickerForm} className="journal-sticker-form" onSubmit={event=>{
              event.preventDefault();
              const title=bookmark.trim();
              const mode=(event.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
              if(mode==="bookmark"){
                saveBookmarks([...bookmarks,{id:crypto.randomUUID(),date,title,color:bookmarkColor}]);
                setBookmark(null);return;
              }
              if(!title)return;
              const previous=sectionStickers.find(item=>item.id===stickerField?.id);
              const sticker={id:stickerField?.id ?? crypto.randomUUID(),title,color:bookmarkColor,parent:previous?.parent ?? activeHeft?.id};
              void saveSectionSticker(sticker).then(()=>{
                setBookmark(null);
                if(mode==="default")addDefault(sticker);
              }).catch(report);
            }}>
              <input autoFocus aria-label="Stickertitel" placeholder="Titel" value={bookmark} maxLength={80} onChange={event=>setBookmark(event.target.value)}/>
              <ColorSwatches name="journal-sticker" value={bookmarkColor} presets={stickerColors} onChange={event=>setBookmarkColor(event.target.value)}/>
              <button type="submit" aria-label="Sticker speichern" disabled={!bookmark.trim()}>Sticker speichern</button>
              {!activeHeft && <button type="submit" value="default" disabled={!bookmark.trim()}>Als Standardabschnitt</button>}
              {!activeHeft && !stickerField && <button type="submit" value="bookmark">Tag markieren</button>}
            </form>}
        </aside>;
  return <div className={embedded?"journal-inline":"journal-layer"} data-docked={docked} data-placed={!!position}>
    <section ref={journal} className="modal notebook-journal"
      style={position && !embedded ? {left:position.x,top:position.y,width:position.width,height:position.height,maxWidth:"calc(100vw - 8px)",maxHeight:"calc(100dvh - 8px)"} : undefined}
      role="region" aria-label="Tagebuch" data-escape-layer
      onPointerEnter={()=>{if(!embedded && !position && !dragging.current)setDocked(false);}}
      onPointerLeave={event=>{
        if(!embedded && !position && !dragging.current && event.relatedTarget instanceof Element && event.relatedTarget.closest(".calendar-workspace"))setDocked(true);
      }}
      onClick={event=>{
        setMenu(null);
        const skip=skipBlankClick.current;skipBlankClick.current=false;
        if(skip || !blankSurface(event.target as Element))return;
        if(bookmark!==null){setBookmark(null);return;}
        if(layoutDraft){setLayoutDraft(null);return;}
        if(!embedded)onClose();
      }} onKeyDown={event=>{if(event.key==="Escape"){event.stopPropagation();if(bookmark!==null)setBookmark(null);else if(layoutDraft)setLayoutDraft(null);else if(preview)setPreview(null);else if(menu)setMenu(null);else if(!embedded)onClose();}}}>
      {!embedded && <header className="journal-header" onPointerDown={beginDrag} title="Tagebuch verschieben">
        <BookOpen size={20}/><h2>Tagebuch</h2>
        {viewButtons}
        {searchField}
        <button type="button" className="icon-button" aria-label="Tagebuchlayout einstellen" aria-expanded={!!layoutDraft}
          onClick={layout}><Settings2 size={17}/></button>
        <button type="button" data-close aria-label="Tagebuch schließen" onClick={onClose}><X size={18}/></button>
      </header>}
      {embedded && <details className="journal-inline-tools" ref={inlineMenu}>
        <summary aria-label="Tagebuchoptionen" title="Tagebuchoptionen"><MoreHorizontal size={17}/></summary>
        <div className="journal-inline-menu">
          {viewButtons}
          {searchField}
          <button type="button" className="secondary-button" onClick={layout}><Settings2 size={14}/> Seitenlayout</button>
        </div>
      </details>}
      <div className="journal-body">
        <main className="journal-page" onDragOver={event=>{
          if(!event.dataTransfer.types.includes(stickerDragType))return;
          event.preventDefault();event.dataTransfer.dropEffect="copy";
        }} onDrop={event=>{
          const sticker=sectionStickers.find(item=>item.id===event.dataTransfer.getData(stickerDragType));
          if(!sticker)return;
          event.preventDefault();event.stopPropagation();placeSticker(sticker);
        }}>
          {search ? <div className="journal-results">
            {entries.map(entry=><button type="button" key={entry.key} onClick={()=>{
              if(entry.date && !entry.key.startsWith("journal-heft:"))choose(entry.date);
              else if(entry.key.startsWith("journal-heft:")){
                const sticker=sectionStickers.find(item=>journalHeftKey(item.id)===entry.key);
                if(sticker)openSticker(sticker);
              }
            }}><strong>{entry.date?dateLabel(entry.date):"Notiz"}</strong><span>{entry.text.slice(0,180)}</span></button>)}
            {!entries.length && <p>Keine passenden Einträge.</p>}
          </div> : layoutDraft ? <JournalLayoutEditor fields={layoutDraft} busy={savingLayout} onChange={setLayoutDraft} onSave={saveLayout} onSticker={startSticker}
            available={sectionStickers.filter(sticker=>!isBuiltIn(sticker) && !sticker.parent && !layoutDraft.some(field=>field.id===sticker.id))}/>
            : activeHeft ? <section className="journal-heft" style={{"--sticker-color":activeHeft.color} as React.CSSProperties}>
              <h3>{activeHeft.title}</h3>
              <JournalFieldEditor key={activeHeft.id} field={activeHeft} noteKey={journalHeftKey(activeHeft.id)}
                value={notes[journalHeftKey(activeHeft.id)]||""} onSave={onSave} preferences={preferences}/>
              {pages.filter(page=>page.date && page.key===journalFieldKey(page.date,activeHeft.id))
                .sort((a,b)=>b.date!.localeCompare(a.date!)).map(page=><article key={page.key}>
                  <button type="button" onClick={()=>{choose(page.date!);focusField(activeHeft.id);}}>{dateLabel(page.date!)}</button>
                  <JournalFieldEditor field={activeHeft} noteKey={page.key}
                    value={notes[page.key]||""} onSave={onSave} preferences={preferences}/>
                </article>)}
              {activeHeft.id===learningsSticker.id && lessons.map((lesson,index)=><article key={`${lesson.date}:${index}`}>
                <button type="button" onClick={()=>{choose(lesson.date);focusField(activeHeft.id);}}>{dateLabel(lesson.date)}</button>
                <p>{lesson.text}</p>
              </article>)}
            </section>
            : summary ? <div className="journal-period">
              {dateControls}
              <h3>{dateLabel(summary.start)} – {dateLabel(summary.end)}</h3>
              {summary.days.map(day=>{
                const dayFields=journalPageSections(notes,day,sectionStickers).flatMap(field=>[
                  {id:field.id,title:field.title,text:journalFieldContent(notes[journalFieldKey(day,field.id)]||"").text},
                  {id:`${field.id}:free`,title:"",text:notes[journalFieldKey(day,field.id)]?undefined:journalFieldContent(notes[journalFreeLineKey(day,field.id)]||"").text},
                ]).filter(field=>field.text?.trim());
                const page=pages.find(entry=>entry.key===journalPageKey(day));
                const dayLessons=lessons.filter(lesson=>lesson.date===day);
                const mood=moods[day];
                const moodLine=!mood && pages.find(entry=>entry.key===journalMoodKey(day))?.text;
                if(!page && !dayFields.length && !dayLessons.length && !mood && !moodLine)return null;
                return <article key={day}>
                  <button type="button" onClick={()=>choose(day)}>{parseDate(day).toLocaleDateString("de-DE",{weekday:"long",day:"numeric",month:"long"})}</button>
                  {mood && <p style={{color:moodPresentation(mood).color}}>{[moodPresentation(mood).label,mood.reason].filter(Boolean).join(" · ")}</p>}
                  {moodLine && <div className="journal-period-entry">{moodLine}</div>}
                  {page && <div className="journal-period-entry">{readNoteLines(notes[page.key]||"").map(line=>line.text).filter(Boolean).join("\n")}</div>}
                  {dayFields.map(field=><div key={field.id} className="journal-period-entry">{field.title && <strong>{field.title}</strong>}<p>{field.text}</p></div>)}
                  {dayLessons.map((lesson,index)=><p key={index}>{lesson.text}</p>)}
                </article>;
              })}
              {!summary.days.some(day=>moods[day] || lessons.some(lesson=>lesson.date===day) || pages.some(page=>page.date===day &&
                !page.key.startsWith("journal-heft:"))) && <p>In diesem Zeitraum gibt es keine Einträge.</p>}
            </div> : section==="moods" ? <>
              <MoodTracker date={date} moods={moods} onDay={choose} renderDay={day=>
                <JournalMoodRow key={day} preferences={preferences} date={day} value={moods[day]} stored={notes[journalMoodKey(day)]}
                  registerSelection={registerSelection} save={text=>onSave(journalMoodKey(day),text)}/>}/>
              {onToggleCalendarMoods && <button className="secondary-button mood-main-calendar-toggle" type="button"
                aria-pressed={calendarMoods} onClick={onToggleCalendarMoods}>Farben auch im Hauptkalender</button>}
          </> : <>
            <JournalEditor key={date} value={notes[journalPageKey(date)]||""} date={date} preferences={preferences} swipeDays={embedded} registerSelection={registerSelection}
              dateControls={<>
                <button className="journal-add-section" type="button" aria-label="Abschnitt hinzufügen" title="Abschnitt hinzufügen"
                  onClick={()=>setLayoutDraft([...fields,{id:crypto.randomUUID(),title:""}])}><Plus size={15}/></button>
                {dateControls}
              </>}
              mood={<JournalMoodRow preferences={preferences} date={date} registerSelection={registerSelection} value={moods[date]} stored={notes[journalMoodKey(date)]} save={text=>onSave(journalMoodKey(date),text)}/>}
              sections={pageFields.map(field=><JournalSectionLine key={field.id} date={date} field={field} notes={notes} onSave={onSave} registerSelection={registerSelection} preferences={preferences}
                onRemove={()=>void hideSection(field.id)}
                lessons={field.id===learningsSticker.id ? lessons.filter(lesson=>lesson.date===date).map(lesson=>lesson.text) : []}/>)}
              save={text=>onSave(journalPageKey(date),text)}/>
          </>}
        </main>
        {stickers}
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
    {pinnedArrows && !search && !activeHeft && createPortal(
      <div className="journal-pinned-arrows" style={{
        left:pinnedArrows.rects[0].left,
        width:pinnedArrows.rects[1].right-pinnedArrows.rects[0].left,
        height:pinnedArrows.rects[0].height,
        ...(pinnedArrows.frameHeight===undefined ? {top:pinnedArrows.rects[0].top} :
          {bottom:pinnedArrows.frameHeight-pinnedArrows.rects[0].bottom}),
      }} onPointerEnter={cancelArrowLeave} onPointerLeave={()=>{
        cancelArrowLeave();
        arrowLeaveTimer.current=setTimeout(()=>setArrowsReturning(true),240);
      }}>{pinnedArrows.rects.map((position,index)=>dateArrow(index===0?-1:1,position))}</div>,
      document.body,
    )}
  </div>;
}
