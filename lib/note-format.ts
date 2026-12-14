import { noteFonts, type NoteFont } from "./note-todos.ts";

export type NoteRun = {
  text: string;
  font?: NoteFont;
  size?: number;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
};

export function validNoteRuns(value: unknown, text: string): NoteRun[] | undefined {
  if (!Array.isArray(value) || value.length > 1500) return undefined;
  const runs: NoteRun[] = [];
  for (const item of value) {
    if (!item || typeof item.text !== "string") return undefined;
    const run: NoteRun = {text:item.text};
    if (typeof item.font === "string" && Object.hasOwn(noteFonts,item.font)) run.font=item.font as NoteFont;
    if (Number.isFinite(item.size) && item.size>=8 && item.size<=48) run.size=item.size;
    if (typeof item.color==="string" && /^#[0-9a-f]{3,8}$|^rgba?\([\d., %]+\)$/i.test(item.color)) run.color=item.color;
    for (const key of ["bold","italic","underline"] as const) {
      if(typeof item[key]==="boolean")run[key]=item[key];
    }
    runs.push(run);
  }
  if (runs.map(run=>run.text).join("") !== text || !runs.some(run=>Object.keys(run).length>1)) return undefined;
  return runs;
}

export function sliceNoteRuns(runs: NoteRun[], start: number, end: number) {
  let offset=0;
  return runs.flatMap(run=>{
    const text=run.text.slice(Math.max(0,start-offset), Math.max(0,end-offset));
    offset+=run.text.length;
    return text ? [{...run,text}] : [];
  });
}

type ChecklistLine = {
  text: string;
  box: boolean;
  plain?: boolean;
  moodStrong?: true;
  done?: boolean;
  runs?: NoteRun[];
  size?: number;
  color?: string;
  bold?: boolean;
  italic?: boolean;
};

export function withoutChecklistBox<T extends ChecklistLine>(line: T): T {
  return {...line,box:false,plain:true,done:false};
}

export function addChecklistBoxAtCaret<T extends ChecklistLine>(line:T,caret:number) {
  const offset=Math.max(0,Math.min(caret,line.text.length));
  const start=offset>0?line.text.lastIndexOf("\n",offset-1)+1:0;
  if(line.box && start===0)return null;
  const nextBreak=line.text.indexOf("\n",offset);
  const end=nextBreak<0?line.text.length:nextBreak;
  const fragment=(from:number,to:number)=>{
    const text=line.text.slice(from,to);
    return {text,runs:line.runs && sliceNoteRuns(line.runs,from,to),
      size:line.size,color:line.color,bold:line.bold,italic:line.italic};
  };
  const checkbox:ChecklistLine={...fragment(start,end),box:true,done:false};
  const rows:Array<T | ChecklistLine>=[];
  if(start>0)rows.push({...line,...fragment(0,start-1)});
  rows.push(start===0?{...line,...checkbox,plain:undefined}:checkbox);
  if(end<line.text.length)rows.push({...fragment(end+1,line.text.length),box:false,plain:true});
  return {rows,checkboxIndex:start>0?1:0,caret:offset-start};
}

export function splitNotebookLine<T extends ChecklistLine>(
  lines: readonly T[], index: number, start: number, end: number, nextBox = false,
): Array<T | ChecklistLine> {
  const line=lines[index];
  const before={
    ...line,
    text:line.text.slice(0,start),
    runs:line.runs && sliceNoteRuns(line.runs,0,start),
  };
  const next:ChecklistLine={
    text:line.text.slice(end),
    box:nextBox,
    moodStrong:line.moodStrong,
    runs:line.runs && sliceNoteRuns(line.runs,end,line.text.length),
    size:line.size,color:line.color,bold:line.bold,italic:line.italic,
  };
  return [...lines.slice(0,index),before,next,...lines.slice(index+1)];
}

export function finishChecklistLine<T extends ChecklistLine>(lines: readonly T[], index: number, start: number, end: number) {
  return splitNotebookLine(lines,index,start,end,true)
    .map((row,position)=>position!==index+1 && row.box && !row.text.trim() ? withoutChecklistBox(row) : row);
}
