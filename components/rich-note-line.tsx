"use client";
import { createPortal } from "react-dom";
import ColorSwatches from "@/components/color-swatches";
import { Flag } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyEvent } from "react";
import { noteFonts, noteFontCss, type NoteFont, type NotePreferences } from "@/lib/note-todos";

import type { NoteRun } from "@/lib/note-format";
export type { NoteRun } from "@/lib/note-format";
type Style=Omit<NoteRun,"text">;
function readRuns(root:HTMLElement) {
  const runs:NoteRun[]=[];
  function add(text:string,style:Style) {
    if(!text)return;
    const last=runs.at(-1);
    if(last && JSON.stringify({...last,text:""})===JSON.stringify({...style,text:""}))last.text+=text;
    else runs.push({...style,text});
  }
  function visit(node:Node,style:Style) {
    if(node.nodeType===Node.TEXT_NODE){add(node.textContent || "",style);return;}
    if(!(node instanceof HTMLElement))return;
    if(node.tagName==="BR"){add("\n",style);return;}
    if(["DIV","P"].includes(node.tagName) && runs.length && !runs.at(-1)?.text.endsWith("\n"))add("\n",style);
    const family=node.style.fontFamily || node.getAttribute("face") || "";
    const font=(Object.keys(noteFonts) as NoteFont[]).find((key)=>family.toLowerCase().includes(key==="system"?"system-ui":key));
    const size=parseInt(node.style.fontSize,10);
    const color=node.style.color || node.getAttribute("color") || "";
    const next={...style,
      ...(font?{font}:{}),...(size>=8 && size<=48?{size}:{}),
      ...(/^#[0-9a-f]{3,8}$|^rgba?\([\d., %]+\)$/i.test(color)?{color}:{}),
      ...(["B","STRONG"].includes(node.tagName)||/^(bold|[6-9]00)$/.test(node.style.fontWeight)?{bold:true}:node.style.fontWeight?{bold:false}:{}),
      ...(["I","EM"].includes(node.tagName)||node.style.fontStyle==="italic"?{italic:true}:node.style.fontStyle?{italic:false}:{}),
      ...(node.tagName==="U"||node.style.textDecoration.includes("underline")?{underline:true}:node.style.textDecoration?{underline:false}:{}),
    };
    node.childNodes.forEach((child)=>visit(child,next));
  }
  root.childNodes.forEach((node)=>visit(node,{}));
  return runs;
}
function renderRuns(root:HTMLElement,runs:NoteRun[]) {
  const fragment=document.createDocumentFragment();
  for(const run of runs){
    if(!run.text)continue;
    const span=document.createElement("span");span.textContent=run.text;
    if(run.font && Object.hasOwn(noteFontCss,run.font))span.style.fontFamily=noteFontCss[run.font];
    if(run.size && run.size>=8 && run.size<=48)span.style.fontSize=`${run.size}px`;
    if(run.color && /^#[0-9a-f]{3,8}$|^rgba?\([\d., %]+\)$/i.test(run.color))span.style.color=run.color;
    if(run.bold!==undefined)span.style.fontWeight=run.bold?"bold":"normal";
    if(run.italic!==undefined)span.style.fontStyle=run.italic?"italic":"normal";
    if(run.underline!==undefined)span.style.textDecoration=run.underline?"underline":"none";
    fragment.append(span);
  }
  root.replaceChildren(fragment);
}
export function richNoteOffset(editor:HTMLElement,node:Node,offset:number) {
  const prefix=document.createRange();
  prefix.selectNodeContents(editor);
  prefix.setEnd(node,offset);
  const fragment=document.createElement("div");
  fragment.append(prefix.cloneContents());
  return readRuns(fragment).reduce((count,run)=>count+run.text.length,0);
}
export function richNotePoint(editor:HTMLElement,offset:number):[Node,number] {
  const walker=document.createTreeWalker(editor,NodeFilter.SHOW_TEXT);
  for(let node=walker.nextNode();node;node=walker.nextNode()){
    const length=node.textContent?.length ?? 0;
    if(offset<=length)return [node,Math.max(0,offset)];
    offset-=length;
  }
  return [editor,editor.childNodes.length];
}

function updateEditor(editor:HTMLElement,runs:NoteRun[]) {
  const selection=window.getSelection();
  const anchor=selection?.anchorNode,focus=selection?.focusNode;
  const offsets=selection && anchor && focus && editor.contains(anchor) && editor.contains(focus) ? [
    richNoteOffset(editor,anchor,selection.anchorOffset),
    richNoteOffset(editor,focus,selection.focusOffset),
  ] : null;
  renderRuns(editor,runs);
  if(offsets && selection)selection.setBaseAndExtent(
    ...richNotePoint(editor,offsets[0]),...richNotePoint(editor,offsets[1]),
  );
}
export type TodoFlag = "red" | "yellow" | "green";
export default function RichNoteLine({text,runs,label,preferences,onChange,onBlur,onFocus,onFiles,autoFocus=false,compact=false,placeholder="Notiz schreiben …",onCaret,onKeyDown,maxLength,onMakeTodos,onTodoFlag,todoFlag,onFormatTextRange,canFlagTextRange}:{
  text:string;runs?:NoteRun[];label:string;preferences:NotePreferences;
  onChange:(text:string,runs:NoteRun[])=>void;onBlur:()=>unknown;onFocus?:()=>void;onFiles?:(files:File[])=>void;
  autoFocus?:boolean;compact?:boolean;placeholder?:string;maxLength?:number;
  onMakeTodos?:(start:number,end:number)=>void;
  onTodoFlag?:(flag:TodoFlag)=>void;
  todoFlag?:TodoFlag;
  onFormatTextRange?:(command:string,value?:string,size?:number)=>void;
  canFlagTextRange?:()=>boolean;
  onCaret?:(position:number)=>void;
  onKeyDown?:(event:ReactKeyEvent<HTMLDivElement>,start:number,end:number)=>void;
}){
  const field=useRef<HTMLDivElement>(null);
  const menu=useRef<HTMLDivElement>(null);
  const selection=useRef<Range|null>(null);
  const last=useRef("");
  const composing=useRef(false);
  const [open,setOpen]=useState(false);
  const [position,setPosition]=useState({x:0,y:0,above:true});
  const captureSelection=useCallback(()=>{
    const editor=field.current;
    const current=window.getSelection();
    const range=current?.rangeCount ? current.getRangeAt(0) : null;
    if(menu.current?.contains(document.activeElement) ||
      document.activeElement?.closest(".color-popup")) return false;
    const inEditor=editor && range && (editor.contains(range.commonAncestorContainer) ||
      (onFormatTextRange && editor.contains(range.startContainer) &&
        editor.closest(".planner-notepad")?.contains(range.endContainer)));
    if(!editor || editor.closest(".area-selection-mode") || !range || range.collapsed || !inEditor) {
      selection.current=null;
      setOpen(false);
      return false;
    }
    selection.current=range.cloneRange();
    const rect=range.getBoundingClientRect();
    const above=rect.top>=58;
    const x=Math.max(8,Math.min(rect.left,window.innerWidth-(menu.current?.offsetWidth || 320)-8));
    setPosition({x,y:above?rect.top-6:rect.bottom+6,above});
    setOpen(true);
    return true;
  },[Boolean(onFormatTextRange)]);
  useEffect(()=>{
    document.addEventListener("selectionchange",captureSelection);
    return ()=>document.removeEventListener("selectionchange",captureSelection);
  },[captureSelection]);
  useLayoutEffect(()=>{
    if(!open || !menu.current) return;
    const width=menu.current.offsetWidth;
    const left=Math.max(8,Math.min(position.x,window.innerWidth-width-8));
    if(left!==position.x)setPosition(current=>({...current,x:left}));
  },[open,position.x]);
  useEffect(()=>{if(autoFocus)field.current?.focus({preventScroll:true});},[autoFocus]);
  useLayoutEffect(()=>{
    const current=runs || (text?[{text}]:[]);
    const signature=JSON.stringify(current);
    const editor=field.current;
    if(!editor || composing.current || last.current===signature)return;
    if(JSON.stringify(readRuns(editor))!==signature)updateEditor(editor,current);
    last.current=signature;
  },[text,runs]);
  useEffect(()=>{
    if(!open)return;
    const outside=(event:PointerEvent)=>{if(event.target instanceof Node && !menu.current?.contains(event.target) && !field.current?.contains(event.target) && !(event.target instanceof Element && event.target.closest(".color-popup")))setOpen(false);};
    const escape=(event:KeyboardEvent)=>{if(event.key==="Escape")setOpen(false);};
    document.addEventListener("pointerdown",outside,true);document.addEventListener("keydown",escape,true);
    return ()=>{document.removeEventListener("pointerdown",outside,true);document.removeEventListener("keydown",escape,true);};
  },[open]);
  function offsets(){
    const active=window.getSelection(), editor=field.current;
    if(!active?.rangeCount || !editor)return [0,0] as const;
    const current=active.getRangeAt(0);
    if(!editor.contains(current.commonAncestorContainer))return [0,0] as const;
    return [richNoteOffset(editor,current.startContainer,current.startOffset),
      richNoteOffset(editor,current.endContainer,current.endOffset)] as const;
  }
  const sync=()=>{
    if(!field.current || composing.current)return;
    const editor=field.current;
    const placeholder=editor.childNodes.length===1 && editor.firstChild instanceof HTMLBRElement;
    const next=placeholder ? [] : readRuns(editor);
    if(placeholder)editor.replaceChildren();
    if(maxLength && next.reduce((count,run)=>count+run.text.length,0)>maxLength){
      updateEditor(editor,runs || [{text}]);return;
    }
    onCaret?.(offsets()[0]);
    last.current=JSON.stringify(next);
    onChange(next.map((run)=>run.text).join(""),next);
  };
  function apply(command:string,value?:string,size?:number){
    const editor=field.current,range=selection.current,current=window.getSelection();
    if(!editor || !range || !current)return;
    if(!editor.contains(range.commonAncestorContainer)){
      onFormatTextRange?.(command,value,size);
      setOpen(false);
      return;
    }
    editor.focus();current.removeAllRanges();current.addRange(range);
    document.execCommand(command,false,value);
    if(size)editor.querySelectorAll<HTMLElement>('font[size="7"]').forEach((item)=>{item.removeAttribute("size");item.style.fontSize=`${size}px`;});
    sync();
  }
  function stepSize(delta:number){
    const node=selection.current?.startContainer;
    const style=node?.parentElement && getComputedStyle(node.parentElement);
    const size=Number.parseFloat(style?.fontSize || "") || preferences.size;
    apply("fontSize","7",Math.min(48,Math.max(8,size+delta)));
  }
  return <div className="rich-note-line">
    <div ref={field} className="rich-note-field" role="textbox" aria-label={label} aria-multiline="true" contentEditable suppressContentEditableWarning
      data-placeholder={placeholder} style={{fontFamily:noteFontCss[preferences.font],fontSize:compact?Math.max(11,preferences.size-3):preferences.size}}
      onInput={sync} onCompositionStart={()=>{composing.current=true;}} onCompositionEnd={()=>{composing.current=false;sync();}}
      onBlur={onBlur} onFocus={onFocus} onPointerUp={()=>{onCaret?.(offsets()[0]);captureSelection();}} onKeyUp={()=>{onCaret?.(offsets()[0]);captureSelection();}}
      onKeyDown={event=>onKeyDown?.(event,...offsets())}
      onContextMenu={(event)=>{
        if(!captureSelection())return;
        event.preventDefault();event.stopPropagation();
      }}
      onPaste={(event)=>{
        event.preventDefault();
        if(event.clipboardData.files.length){onFiles?.(Array.from(event.clipboardData.files));return;}
        document.execCommand("insertText",false,event.clipboardData.getData("text/plain"));
      }}
    />
    {open && createPortal(<div ref={menu} className="note-format note-selection-toolbar selection-toolbar" aria-label="Markierten Text formatieren"
      style={{left:position.x,top:position.y,transform:position.above?"translateY(-100%)":undefined}}>
      <label>Schrift <select defaultValue="" onChange={(event)=>apply("fontName",noteFontCss[event.target.value as NoteFont])}>
        <option disabled value="">Auswählen</option>{Object.entries(noteFonts).map(([key,name])=><option key={key} value={key} style={{fontFamily:noteFontCss[key as NoteFont]}}>{name}</option>)}
      </select></label>
      <button type="button" className="note-size-down" aria-label="Schrift verkleinern" onMouseDown={event=>event.preventDefault()} onClick={()=>stepSize(-2)}>A</button>
      <button type="button" className="note-size-up" aria-label="Schrift vergrößern" onMouseDown={event=>event.preventDefault()} onClick={()=>stepSize(2)}>A</button>
      {([["bold","Fett","B"],["italic","Kursiv","I"],["underline","Unterstrichen","U"]] as const).map(([key,label,letter])=>
        <button type="button" key={key} className={`note-style-${key}`} aria-label={label} title={label}
          onMouseDown={(event)=>event.preventDefault()} onClick={()=>apply(key)}>{letter}</button>)}
      {onMakeTodos && (!field.current || !selection.current || field.current.contains(selection.current.commonAncestorContainer)) && <button type="button" aria-label="Auswahl zu To-dos machen" title="Auswahl zu To-dos machen · Ohne Textauswahl: Strg + X"
        onMouseDown={event=>event.preventDefault()} onClick={()=>{
          const range=selection.current, current=window.getSelection();
          if(!range || !current)return;
          field.current?.focus();current.removeAllRanges();current.addRange(range);
          onMakeTodos(...offsets());current.removeAllRanges();setOpen(false);
        }}>☑</button>}
      {onTodoFlag && canFlagTextRange?.()!==false && ([["red","Rote"],["yellow","Gelbe"],["green","Grüne"]] as const).map(([flag,name])=>
        <button key={flag} type="button" data-note-flag={flag} aria-label={`${name} To-do-Flagge`}
          aria-pressed={todoFlag===flag} onMouseDown={event=>event.preventDefault()}
          onClick={()=>onTodoFlag(flag)}><Flag size={14}/></button>)}
      <ColorSwatches name="rich-note-line-0" label="Textfarbe" rememberCustom onChange={(event)=>{
        apply("foreColor",event.target.value);
        void onBlur();
      }}/>
    </div>,document.body)}
  </div>;
}
