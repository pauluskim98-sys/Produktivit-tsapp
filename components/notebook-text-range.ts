import { richNoteOffset, richNotePoint } from "./rich-note-line";

type Point = { field:HTMLElement; row:number; node:Node; offset:number; beforeBox?:boolean };
export type NotebookTextRange = {
  start:Point;
  end:Point;
  from:number;
  to:number;
  range:Range;
};

export function notebookTextPoint(target:EventTarget|null,x:number,y:number):Point|null {
  if(!(target instanceof Element))return null;
  const box=target.closest<HTMLElement>(".note-before-checkbox,.note-line > input[type=checkbox]");
  const row=target.closest<HTMLElement>("[data-notebook-row-index]");
  const field=target.closest<HTMLElement>(".rich-note-field") ?? (box ? row?.querySelector<HTMLElement>(".rich-note-field") : null);
  if(!field || !row)return null;
  if(box){
    const rect=box.getBoundingClientRect();
    return {field,row:Number(row.dataset.notebookRowIndex),node:field,offset:0,
      beforeBox:box.classList.contains("note-before-checkbox") || x<rect.left+rect.width/2};
  }
  const caret=document.caretRangeFromPoint(x,y);
  if(caret && field.contains(caret.startContainer)){
    return {field,row:Number(row.dataset.notebookRowIndex),node:caret.startContainer,offset:caret.startOffset};
  }
  return {field,row:Number(row.dataset.notebookRowIndex),node:field,
    offset:x<field.getBoundingClientRect().left?0:field.childNodes.length};
}

export function notebookTextRange(anchor:Point,focus:Point):NotebookTextRange|null {
  if(anchor.row===focus.row && !!anchor.beforeBox===!!focus.beforeBox)return null;
  const forward=anchor.row<focus.row || (anchor.row===focus.row && anchor.beforeBox);
  const [start,end]=forward?[anchor,focus]:[focus,anchor];
  if(!start.field.isConnected || !end.field.isConnected)return null;
  const range=document.createRange();
  range.setStart(start.node,start.offset);
  range.setEnd(end.node,end.offset);
  return {start,end,range,from:richNoteOffset(start.field,start.node,start.offset),
    to:richNoteOffset(end.field,end.node,end.offset)};
}

export function focusNotebookText(field:HTMLElement,offset:number) {
  field.focus({preventScroll:true});
  window.getSelection()?.collapse(...richNotePoint(field,offset));
}
