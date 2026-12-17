"use client";

import { ArrowUpRight, Flag, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { dateKey, isDateKey, parseDate, relativeCalendarDay } from "@/lib/dates";
import { taskDay } from "@/lib/planner-day";
import { importedEventDisplayTitle } from "@/lib/subjects";
import { eventFlag, taskPriority } from "@/lib/task-colors";
import type { CalendarConnection, CalendarEvent, Todo } from "@/lib/types";

export type CalendarSearchResult = {
  id: string;
  title: string;
  day: string | null;
  due?: string;
  time: string;
  calendar: string;
  searchable: string;
  high: boolean;
  upcoming: boolean;
  event?: CalendarEvent;
};

const normalize = (text: string) =>
  text.toLocaleLowerCase("de").normalize("NFD").replace(/\p{M}/gu, "").replace(/ß/g, "ss");

export default function CalendarSearch({inputRef, query, onQuery, todos, events, connections, onOpen}: {
  inputRef: RefObject<HTMLInputElement | null>;
  query: string;
  onQuery: (query: string) => void;
  todos: Todo[];
  events: CalendarEvent[];
  connections: CalendarConnection[];
  onOpen: (result: CalendarSearchResult) => void;
}) {
  const [open,setOpen]=useState(false);
  const [index,setIndex]=useState(-1);
  const root=useRef<HTMLDivElement>(null);
  const dateLabel=(day:string|null)=>day ? parseDate(day).toLocaleDateString("de-DE") : "Ohne Datum";
  const today=dateKey(new Date());
  const results=useMemo(()=>{
    const names=new Map(connections.map(calendar=>[calendar.id,calendar.name]));
    const now=new Date();
    const today=dateKey(now);
    const entries:CalendarSearchResult[]=[
      ...todos.filter(todo=>todo.title.trim()).map(todo=>{
        const day=taskDay(todo);
        return {
        id:todo.id,title:todo.title,day,due:isDateKey(todo.deadline)?todo.deadline:undefined,time:todo.time,calendar:"LifeMap",
        searchable:[todo.description,todo.notes,todo.location,...todo.tags].filter(Boolean).join(" "),
          high:taskPriority(todo)==="high",
          upcoming:!!day && !todo.done && !todo.tags.includes("stored") &&
            (day>today || (day===today && (!todo.time || new Date(`${day}T${todo.time}`)>=now))),
        };
      }),
      ...events.map(event=>{
        const timestamp=new Date(event.start);
        return {
          id:event.id,title:importedEventDisplayTitle(event.title),day:event.allDay ? event.start.slice(0,10) : dateKey(timestamp),
          time:event.allDay ? "" : timestamp.toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"}),
          calendar:names.get(event.connectionId) ?? "Importierter Kalender",
          searchable:[event.title,event.originalTitle,event.location,event.description].filter(Boolean).join(" "),
          high:eventFlag(event)==="red",
          upcoming:event.allDay ? event.end.slice(0,10)>today : timestamp>=now,
          event,
        };
      }),
    ];
    const needle=normalize(query.trim());
    const terms=needle.split(/\s+/).filter(Boolean);
    const order=(entry:CalendarSearchResult)=>entry.day ? Number(entry.day<today) : 2;
    const matches=entries.filter(entry=>{
      if(!terms.length)return entry.high && entry.upcoming;
      const text=normalize([entry.title,entry.searchable,entry.calendar,dateLabel(entry.day),entry.day,entry.time].join(" "));
      return terms.every(term=>text.includes(term));
    }).sort((a,b)=>
      Number(normalize(b.title).startsWith(needle))-Number(normalize(a.title).startsWith(needle)) ||
      order(a)-order(b) ||
      (order(a)===1 ? (b.day || "").localeCompare(a.day || "") : (a.day || "").localeCompare(b.day || "")) ||
      a.time.localeCompare(b.time) || a.title.localeCompare(b.title,"de"),
    );
    return matches;
  },[todos,events,connections,query,open]);
  const close=()=>{setOpen(false);setIndex(-1);};
  const choose=(row:CalendarSearchResult)=>{close();inputRef.current?.blur();onOpen(row);};

  useEffect(()=>{
    if(!open)return;
    const dismiss=(event:PointerEvent)=>{
      if(!root.current?.contains(event.target as Node))close();
    };
    document.addEventListener("pointerdown",dismiss);
    return()=>document.removeEventListener("pointerdown",dismiss);
  },[open]);
  useEffect(()=>{
    if(index>=0)document.getElementById(`calendar-result-${index}`)?.scrollIntoView({block:"nearest"});
  },[index]);
  return <div className="calendar-search" ref={root}>
    <div className="search-field">
      <Search size={15}/>
      <input ref={inputRef} role="combobox" aria-label="Aufgaben und Termine suchen" placeholder="Suchen"
        value={query} aria-autocomplete="list" aria-expanded={open} aria-controls={open?"calendar-search-results":undefined}
        aria-activedescendant={open&&index>=0?`calendar-result-${index}`:undefined}
        onFocus={()=>setOpen(true)}
        onChange={event=>{onQuery(event.target.value);setOpen(true);setIndex(-1);}}
        onKeyDown={event=>{
          if(event.nativeEvent.isComposing)return;
          if(event.key==="Escape"){event.preventDefault();event.stopPropagation();close();onQuery("");event.currentTarget.blur();}
          if(["ArrowDown","ArrowUp"].includes(event.key) && results.length){
            event.preventDefault();event.stopPropagation();setOpen(true);
            setIndex(current=>current<0?(event.key==="ArrowDown"?0:results.length-1):(current+(event.key==="ArrowDown"?1:results.length-1))%results.length);
          }
          if(event.key==="Enter" && open && results.length){event.preventDefault();event.stopPropagation();choose(results[index] ?? results[0]);}
        }}/>
      {query && <button type="button" aria-label="Suche löschen" onClick={()=>{onQuery("");setIndex(-1);inputRef.current?.focus();}}><X size={13}/></button>}
    </div>
    {open && <div className="calendar-search-popover">
      <div className="calendar-search-caption">{query.trim()?"Suchergebnisse":"Anstehend · hohe Priorität"}</div>
      <div className="calendar-search-results" id="calendar-search-results" role="listbox" aria-label="Kalender-Suchergebnisse">
        {results.map((result,i)=>{
          const date=result.day ?? result.due;
          return <button key={`${result.event?"event":"task"}:${result.id}`} type="button" role="option" tabIndex={-1}
          id={`calendar-result-${i}`} aria-selected={i===index} onPointerMove={()=>setIndex(i)} onClick={()=>choose(result)}>
          {result.high?<Flag size={15} className="calendar-search-red"/>:<Search size={14}/>}
          <span><strong>{result.title}</strong><small>{[dateLabel(date ?? null),result.time,date && relativeCalendarDay(date,today),result.calendar].filter(Boolean).join(" · ")}</small></span>
          <ArrowUpRight size={14}/>
          </button>;
        })}
      </div>
      {!results.length && <p>{query.trim()?"Keine passenden Aufgaben oder Termine.":"Keine anstehenden Termine mit hoher Priorität."}</p>}
    </div>}
  </div>;
}
