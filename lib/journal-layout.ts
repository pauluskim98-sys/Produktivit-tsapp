import { validNoteRuns, type NoteRun } from "./note-format.ts";
import { isDateKey } from "./dates.ts";
import { normalizeMood, type NotebookMood } from "./notebook-layout.ts";

export type JournalField = { id: string; title: string };
export type JournalLayout = { day?: JournalField[]; future?: JournalField[] };
export type JournalSectionSticker = JournalField & { color: string; parent?: string };
export const journalStickerKey = "journal-section-stickers";
export const decisionSticker: JournalSectionSticker = {
  id: "54052d81-44aa-493a-8da1-df9c643e2fac", title: "Decision-Making Journal", color: "#b7d9f5",
};
export const learningsSticker: JournalSectionSticker = {
  id: "5bb4b2da-3183-47bb-bb69-54662858f9e8", title: "Learnings", color: "#d9c4ec",
};
export const builtInJournalStickers = [learningsSticker,decisionSticker];

export const journalPageKey = (date: string) => `journal:${date}`;
export const journalLayoutKey = (date: string) => `journal-layout:${date}`;
export const journalMoodKey = (date: string) => `journal-mood:${date}`;
export const journalMoodReasonLimit=6000;
export const journalFieldKey = (date: string, id: string) => `journal-field:${id}:${date}`;
export const journalFreeLineKey = (date: string, id: string) => `journal-line:${id}:${date}`;
export const journalPlacedKey = (date: string) => `journal-sections:${date}`;
export const journalHiddenKey = (date: string) => `journal-hidden:${date}`;
export const journalHeftKey = (id: string) => `journal-heft:${id}`;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function isJournalKey(key: string): boolean {
  const pattern = /^(?:journal|journal-layout|journal-mood|journal-sections|journal-hidden|journal-(?:field|line):[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}):(\d{4}-\d{2}-\d{2})$/i;
  return key === "journal-bookmarks" || key === journalStickerKey ||
    (key.startsWith("journal-heft:") && uuid.test(key.slice("journal-heft:".length))) ||
    isDateKey(pattern.exec(key)?.[1]);
}

export function readJournalStickers(value?: string): JournalSectionSticker[] {
  try {
    const stored: unknown = JSON.parse(value || "[]");
    return Array.isArray(stored) ? stored.filter(item =>
      item && typeof item.title === "string" && uuid.test(item.id) && /^#[0-9a-f]{6}$/i.test(item.color) &&
      (!item.parent || uuid.test(item.parent)) && !builtInJournalStickers.some(sticker=>sticker.id===item.id)
    ) : [];
  } catch { return []; }
}

export function readPlacedStickers(value?: string): string[] {
  try {
    const stored: unknown = JSON.parse(value || "[]");
    return Array.isArray(stored) ? stored.filter(id => typeof id === "string" && uuid.test(id)) : [];
  } catch { return []; }
}

export function readJournalLayout(value?: string): JournalLayout {
  if (!value) return {};
  try {
    const data = JSON.parse(value);
    const fields = (list: unknown) => Array.isArray(list)
      ? list.filter(field => field && typeof field.id === "string" && typeof field.title === "string") as JournalField[]
      : undefined;
    return { day: fields(data?.day), future: fields(data?.future) };
  } catch {
    return {};
  }
}

export function journalSectionCatalog(notes: Record<string,string>): JournalSectionSticker[] {
  const sections=new Map<string,JournalSectionSticker>();
  for(const key of Object.keys(notes).filter(key=>key.startsWith("journal-layout:")).sort()){
    const layout=readJournalLayout(notes[key]);
    for(const field of [...(layout.future ?? []),...(layout.day ?? [])]){
      if(uuid.test(field.id))sections.set(field.id,{...field,color:"#f5da85"});
    }
  }
  for(const sticker of readJournalStickers(notes[journalStickerKey]))sections.set(sticker.id,sticker);
  for(const sticker of builtInJournalStickers)sections.set(sticker.id,sticker);
  return [...sections.values()];
}

export function journalPageSections(notes: Record<string,string>, date: string, catalog: JournalSectionSticker[]): JournalField[] {
  const sections=new Map<string,JournalField>();
  const defaults=journalFieldsFor(notes,date);
  for(const field of defaults)sections.set(field.id,field);
  for(const id of readPlacedStickers(notes[journalPlacedKey(date)])){
    const sticker=catalog.find(item=>item.id===id);
    if(sticker && !sections.has(id))sections.set(id,sticker);
  }
  for(const sticker of catalog){
    if(!sections.has(sticker.id) && (notes[journalFieldKey(date,sticker.id)]?.trim() || notes[journalFreeLineKey(date,sticker.id)]?.trim()))
      sections.set(sticker.id,sticker);
  }
  for(const sticker of builtInJournalStickers){
    sections.delete(sticker.id);
    sections.set(sticker.id,sticker);
  }
  const hidden=new Set(readPlacedStickers(notes[journalHiddenKey(date)]));
  return [...sections.values()].filter(field=>!hidden.has(field.id));
}

export function journalFieldsFor(notes: Record<string, string>, date: string): JournalField[] {
  const exact = readJournalLayout(notes[journalLayoutKey(date)]);
  return exact.day ?? journalFutureFieldsFor(notes, date);
}

export function journalFutureFieldsFor(notes: Record<string, string>, date: string): JournalField[] {
  for (const key of Object.keys(notes).filter(key => key.startsWith("journal-layout:") && key <= journalLayoutKey(date)).sort().reverse()) {
    const future = readJournalLayout(notes[key]).future;
    if (future) return future;
  }
  return [];
}

export type JournalMoodPoint = string | {text:string; strong?:true; runs?:NoteRun[]};
export type JournalMoodPoints = {pro:JournalMoodPoint[];contra:JournalMoodPoint[]};
type JournalMoodEntry = (NotebookMood | {date:string;score:null;reason:string}) & {
  points?:JournalMoodPoints;
  conclusion?:string;
  conclusionRuns?:NoteRun[];
};

export const moodPointText=(point:JournalMoodPoint)=>typeof point==="string"?point:point.text;
export const moodPointStrong=(point:JournalMoodPoint)=>typeof point!=="string" && point.strong===true;
export const orderMoodPoints=(points:JournalMoodPoint[])=>[...points].sort((a,b)=>Number(moodPointStrong(b))-Number(moodPointStrong(a)));
export function describeJournalMood(entry:JournalMoodEntry) {
  return [
    entry.reason,
    ...(entry.points?.pro.map(moodPointText).filter(Boolean).map(text=>"+ "+text) ?? []),
    ...(entry.points?.contra.map(moodPointText).filter(Boolean).map(text=>"− "+text) ?? []),
    entry.conclusion && "Fazit: "+entry.conclusion,
  ].filter(Boolean).join("\n");
}
export function readJournalMoodEntry(date: string, value: string): JournalMoodEntry | undefined {
  try {
    const mood = JSON.parse(value);
    if (mood?.date !== date) return;
    const entry = mood.score === null && typeof mood.reason === "string"
      ? {date,score:null,reason:mood.reason}
      : normalizeMood({date,score:mood.score,reason:mood.reason,scale:mood.scale});
    if(!entry || (mood.conclusion!==undefined && typeof mood.conclusion!=="string")) return;
    const conclusion=mood.conclusion ? {conclusion:mood.conclusion as string,
      ...(validNoteRuns(mood.conclusionRuns,mood.conclusion) ? {conclusionRuns:validNoteRuns(mood.conclusionRuns,mood.conclusion)} : {}),
    } : {};
    if(mood.points === undefined) return {...entry,...conclusion};
    const {pro,contra}=mood.points ?? {};
    const valid=(item:unknown):item is JournalMoodPoint=>typeof item==="string" || (
      !!item && typeof item==="object" && "text" in item && typeof item.text==="string" &&
      (!("strong" in item) || item.strong===true)
    );
    if(![pro,contra].every(rows=>Array.isArray(rows) && rows.length<=100 && rows.every(valid)))return;
    const normalize=(item:JournalMoodPoint)=>typeof item==="string" ? item : {
      text:item.text,...(item.strong?{strong:true as const}:{}),
      ...(validNoteRuns(item.runs,item.text)?{runs:validNoteRuns(item.runs,item.text)}:{}),
    };
    return {...entry,...conclusion,points:{pro:orderMoodPoints(pro.map(normalize)),contra:orderMoodPoints(contra.map(normalize))}};
  } catch {}
}

export function readJournalMood(date: string, value: string): NotebookMood | undefined {
  const mood=readJournalMoodEntry(date,value);
  return mood && mood.score!==null ? {date,score:mood.score,scale:mood.scale,reason:describeJournalMood(mood)} : undefined;
}
export function updateJournalMood(date:string,value:string,patch:{score?:number|null;reason?:string;points?:JournalMoodPoints;conclusion?:string;conclusionRuns?:NoteRun[]}) {
  const current=readJournalMoodEntry(date,value);
  const score=patch.score===undefined?current?.score ?? null:patch.score;
  const reason=patch.reason ?? current?.reason ?? "";
  const points=patch.points ?? current?.points;
  const conclusion=patch.conclusion ?? current?.conclusion ?? "";
  const conclusionRuns=validNoteRuns(patch.conclusionRuns ?? current?.conclusionRuns,conclusion);
  return JSON.stringify(score===null && !reason && !points && !conclusion ? null :
    {date,score,reason,scale:10,points,conclusion:conclusion || undefined,conclusionRuns});
}
