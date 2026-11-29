"use client";

import { Annoyed, Frown, Meh, Smile, X } from "lucide-react";
import { moodColors, moodLabels, type NotebookMood } from "@/lib/notebook-layout";

const moodFaces = [Smile, Meh, Annoyed, Frown];

export default function NotebookMoodPicker({ day, value, onSave }: {
  day: string;
  value?: NotebookMood;
  onSave: (mood: NotebookMood | null) => void;
}) {
  return <div className="journal-mood-picker" role="group" aria-label="Stimmung">
    {moodFaces.map((Face,index)=><button key={moodLabels[index]} type="button"
        className="journal-mood-face" style={{color:moodColors[index]}}
        aria-label={moodLabels[index]} title={moodLabels[index]}
        aria-pressed={value?.score===index}
        onClick={()=>onSave({date:day,score:index,reason:value?.reason||""})}>
      <Face size={21} aria-hidden="true"/>
    </button>)}
    {value && <button className="journal-mood-remove" type="button" aria-label="Stimmung entfernen"
      title="Stimmung entfernen" onClick={()=>onSave(null)}><X size={13} aria-hidden="true"/></button>}
  </div>;
}
