"use client";

import { CalendarDays, ChevronLeft, ChevronRight, TrendingUp } from "lucide-react";
import { useState, type ReactNode } from "react";
import { periodRange, stepCalendarPeriod, type BrowsePeriod } from "@/lib/calendar-interactions";
import { dateKey, parseDate } from "@/lib/dates";
import { moodBands, moodPresentation, type NotebookMood } from "@/lib/notebook-layout";

const periods = {week:"Woche",month:"Monat",year:"Jahr"} as const;
const weekdays = ["Mo","Di","Mi","Do","Fr","Sa","So"];
const values = Array.from({length:10},(_,i)=>i+1);
const fullDate = new Intl.DateTimeFormat("de-DE",{dateStyle:"full"});
const shortDate = new Intl.DateTimeFormat("de-DE",{day:"2-digit",month:"2-digit"});
const monthDate = new Intl.DateTimeFormat("de-DE",{month:"long"});
const monthYear = new Intl.DateTimeFormat("de-DE",{month:"long",year:"numeric"});
const scoreY = (score:number) => (10.5-score)*10;

export default function MoodTracker({date,moods,onDay,renderDay}:{
  date:string;moods:Record<string,NotebookMood>;onDay:(day:string)=>void;renderDay:(day:string)=>ReactNode;
}) {
  const [period,setPeriod]=useState<BrowsePeriod>("week");
  const [mode,setMode]=useState<"chart"|"calendar">("chart");
  const [anchor,setAnchor]=useState(date);
  const range=periodRange(`${period}:${anchor}`)!;
  const start=parseDate(range.start), end=parseDate(range.end);
  const rangeLabel=period==="year"?start.getFullYear():period==="month"?monthYear.format(start):
    `${shortDate.format(start)} – ${shortDate.format(end)} ${end.getFullYear()}`;
  const rowCount=range.days.length;
  const dateX=(index:number)=>(index+0.5)/rowCount*100;
  const points=range.days.flatMap((day,index)=>{
    const mood=moods[day];
    if(!mood)return [];
    const {score,color}=moodPresentation(mood);
    return score?[{day,x:dateX(index),y:scoreY(score),color}]:[];
  });
  const months=period==="year"?Array.from({length:12},(_,i)=>dateKey(new Date(start.getFullYear(),i,1))):[range.start];
  const label=(day:string)=>{
    const mood=moods[day];
    return [fullDate.format(parseDate(day)),mood ? moodPresentation(mood).label : "",mood?.reason].filter(Boolean).join("\n");
  };
  const calendarDays=(days:string[])=>days.map(day=>{
    const mood=moods[day];
    return <button key={day} type="button" className="mood-calendar-day" data-rated={!!mood} title={label(day)}
      aria-label={label(day)} aria-current={day===dateKey(new Date())?"date":undefined}
      style={{"--mood-color":mood?moodPresentation(mood).color:undefined} as React.CSSProperties}
      onClick={()=>onDay(day)}>{Number(day.slice(-2))}</button>;
  });
  return <section className="mood-tracker" aria-label="Moodtracker">
    <h3>Moodtracker</h3>
    <div className="mood-tracker-controls">
      <div className="journal-view-buttons" aria-label="Zeitraum">
        {Object.entries(periods).map(([key,title])=><button key={key} type="button" aria-pressed={period===key}
          onClick={()=>setPeriod(key as BrowsePeriod)}>{title}</button>)}
      </div>
      <div className="journal-view-buttons" aria-label="Darstellung">
        <button type="button" aria-pressed={mode==="chart"} onClick={()=>setMode("chart")}><TrendingUp size={14}/>Diagramm</button>
        <button type="button" aria-pressed={mode==="calendar"} onClick={()=>setMode("calendar")}><CalendarDays size={14}/>Kalender</button>
      </div>
    </div>
    <div className="mood-tracker-nav">
      <button type="button" aria-label="Vorheriger Zeitraum" onClick={()=>setAnchor(stepCalendarPeriod(anchor,period,-1))}><ChevronLeft size={17}/></button>
      <strong aria-live="polite">{rangeLabel}</strong>
      <button type="button" aria-label="Nächster Zeitraum" onClick={()=>setAnchor(stepCalendarPeriod(anchor,period,1))}><ChevronRight size={17}/></button>
    </div>
    {mode==="chart" ? <div className="mood-chart" role="group" data-period={period} aria-label="Diagramm mit Zeit auf der X-Achse und Stimmung auf der Y-Achse">
      <div className="mood-chart-axis"><strong>Stimmung ↑</strong><span>Zeit →</span></div>
      <div className="mood-chart-scroll">
      <div className="mood-chart-plot">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {values.map(value=><line key={value} x1={0} x2={100} y1={scoreY(value)} y2={scoreY(value)} vectorEffect="non-scaling-stroke"/>)}
          <polyline points={points.map(({x,y})=>`${x},${y}`).join(" ")} vectorEffect="non-scaling-stroke"/>
        </svg>
        {values.map(value=><span key={value} className="mood-chart-score" style={{top:`${scoreY(value)}%`}}>{value}</span>)}
        {range.days.map((day,index)=>{
          const date=parseDate(day);
          if(period==="year" ? date.getDate()!==1 : period==="month" && index%5!==0)return null;
          return <span key={day} className="mood-chart-date" style={{left:`${dateX(index)}%`}}>{period==="year"?monthDate.format(date).slice(0,3):shortDate.format(date)}</span>;
        })}
        {points.map(({day,x,y,color})=><button key={day} type="button" className="mood-chart-point"
          title={label(day)} aria-label={label(day)}
          style={{left:`${x}%`,top:`${y}%`,width:`min(15px,${100/rowCount}%)`,"--mood-color":color} as React.CSSProperties}
          onClick={()=>onDay(day)}/>)}
        {!points.length && <span className="mood-chart-empty">Keine Stimmungseinträge in diesem Zeitraum.</span>}
      </div>
      </div>
    </div> : <div className="mood-calendar" data-period={period}>
      {months.map(month=>{
        const monthRange=period==="week"?range:periodRange(`month:${month}`)!;
        const offset=period==="week"?0:(parseDate(month).getDay()+6)%7;
        return <section className="mood-calendar-month" key={month}>
          {period==="year" && <h4>{monthDate.format(parseDate(month))}</h4>}
          <div className="mood-calendar-grid">
            {weekdays.map(day=><span key={day} aria-hidden="true">{day}</span>)}
            {Array.from({length:offset},(_,index)=><span key={index} aria-hidden="true"/>)}
            {calendarDays(monthRange.days)}
          </div>
        </section>;
      })}
    </div>}
    <div className="mood-tracker-legend">
      {moodBands.map(({through,color,label},i)=><span key={label}>
        <i style={{backgroundColor:color}}/>{(moodBands[i-1]?.through ?? 0)+1}–{through} {label}
      </span>)}
    </div>
    <div className="mood-tracker-day">
      <label>Tag <input type="date" aria-label="Tag für Stimmung und Fazit" value={anchor}
        onChange={event=>{if(event.target.value)setAnchor(event.target.value);}}/></label>
      {renderDay(anchor)}
    </div>
  </section>;
}
