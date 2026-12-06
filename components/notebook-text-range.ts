import { richNoteOffset } from "./rich-note-line";

type Point = { field:HTMLElement; row:number; node:Node; offset:number };
export type NotebookTextRange = {
  start:Point;
  end:Point;
  from:number;
  to:number;
  range:Range;
};

export function notebookTextPoint(target:EventTarget|null,x:number,y:number):Point|null {
  if(!(target instanceof Element))return null;
  const field=target.closest<HTMLElement>(".rich-note-field");
  const row=field?.closest<HTMLElement>("[data-notebook-row-index]");
  if(!field || !row)return null;
  const caret=document.caretRangeFromPoint(x,y);
  if(caret && field.contains(caret.startContainer)){
    return {field,row:Number(row.dataset.notebookRowIndex),node:caret.startContainer,offset:caret.startOffset};
  }
  return {field,row:Number(row.dataset.notebookRowIndex),node:field,
    offset:x<field.getBoundingClientRect().left?0:field.childNodes.length};
}

export function notebookTextRange(anchor:Point,focus:Point):NotebookTextRange|null {
  if(anchor.row===focus.row)return null;
  const [start,end]=anchor.row<focus.row?[anchor,focus]:[focus,anchor];
  if(!start.field.isConnected || !end.field.isConnected)return null;
  const range=document.createRange();
  range.setStart(start.node,start.offset);
  range.setEnd(end.node,end.offset);
  return {start,end,range,from:richNoteOffset(start.field,start.node,start.offset),
    to:richNoteOffset(end.field,end.node,end.offset)};
}

export function focusNotebookText(field:HTMLElement,offset:number) {
  field.focus({preventScroll:true});
  const walker=document.createTreeWalker(field,NodeFilter.SHOW_TEXT);
  for(let node=walker.nextNode();node;node=walker.nextNode()){
    const length=node.textContent?.length ?? 0;
    if(offset<=length){window.getSelection()?.collapse(node,offset);return;}
    offset-=length;
  }
  const range=document.createRange();
  range.selectNodeContents(field);
  range.collapse(false);
  const selection=window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}
