"use client";

import { Annoyed, Frown, Laugh, Smile } from "lucide-react";
import { moodBand, moodBands, type NotebookMood } from "@/lib/notebook-layout";

const moodFaces = [Frown, Annoyed, Smile, Laugh];
const scores = Array.from({length:10},(_,i)=>i+1);
export function journalMoodFace(score?: number) {
  return score === undefined ? Smile : moodFaces[moodBand(score)] ?? Smile;
}

export default function NotebookMoodPicker({ value, onScore }: {
  value?: NotebookMood;
  onScore: (score: number) => void;
}) {
  return <div className="journal-mood-picker" role="group" aria-label="Stimmung">
    <div className="journal-mood-scale">
      {moodBands.map(({through,color,label},index)=>{
        const Face=moodFaces[index];
        return <div key={through} className="journal-mood-band" style={{"--mood-color":color} as React.CSSProperties}>
          <Face className="journal-colored-face" size={14} aria-label={label} role="img"/>
          <div className="journal-mood-values">
            {scores.filter(score=>moodBand(score)===index).map(score=><button key={score} type="button"
              className="journal-mood-face" aria-label={`Stimmung ${score} von 10 · ${label}`}
              aria-pressed={value?.score===score}
              onClick={()=>onScore(score)}>{score}</button>)}
          </div>
        </div>;
      })}
    </div>
  </div>;
}
