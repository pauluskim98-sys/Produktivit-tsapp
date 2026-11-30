"use client";

import { Annoyed, Frown, Laugh, Smile, X } from "lucide-react";
import { useState } from "react";
import { moodBand, moodBands, moodPresentation, type NotebookMood } from "@/lib/notebook-layout";

const moodFaces = [Frown, Annoyed, Smile, Laugh];
const scores = Array.from({length:10},(_,i)=>i+1);

export default function NotebookMoodPicker({ day, value, onSave }: {
  day: string;
  value?: NotebookMood;
  onSave: (mood: NotebookMood | null) => void;
}) {
  const [open,setOpen]=useState(false);
  const selected=value ? moodPresentation(value) : undefined;
  const Face=value ? moodFaces[moodBand(value.score)] ?? Smile : Smile;
  return <div className="journal-mood-picker" role="group" aria-label="Stimmung"
    onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setOpen(false);}}
    onKeyDown={event=>{if(open && event.key==="Escape"){event.stopPropagation();setOpen(false);event.currentTarget.querySelector<HTMLButtonElement>(".journal-mood-toggle")?.focus();}}}>
    <button className="journal-mood-toggle" type="button" aria-label="Stimmung auswählen" aria-expanded={open}
      title={selected?.label || "Stimmung auswählen"} style={{color:selected?.color}} onClick={()=>setOpen(current=>!current)}>
      <Face size={15} aria-hidden="true"/>
      {selected?.score && <span>{selected.score}/10</span>}
    </button>
    {open && <div className="journal-mood-scale">
      {moodBands.map(({through,color,label},index)=>{
        const Face=moodFaces[index];
        return <div key={through} className="journal-mood-band" style={{"--mood-color":color} as React.CSSProperties}>
          <Face size={14} aria-label={label} role="img"/>
          <div className="journal-mood-values">
            {scores.filter(score=>moodBand(score)===index).map(score=><button key={score} type="button"
              className="journal-mood-face" aria-label={`Stimmung ${score} von 10 · ${label}`}
              aria-pressed={value?.score===score}
              onClick={()=>{onSave({date:day,score,scale:10,reason:value?.reason||""});setOpen(false);}}>{score}</button>)}
          </div>
        </div>;
      })}
      {value && <button className="journal-mood-remove" type="button" aria-label="Stimmung entfernen"
        title="Stimmung entfernen" onClick={()=>{onSave(null);setOpen(false);}}><X size={13} aria-hidden="true"/></button>}
    </div>}
  </div>;
}
