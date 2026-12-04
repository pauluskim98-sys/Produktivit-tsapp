"use client";

import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { BookOpen, CalendarDays, FileText, Map, Plus, X } from "lucide-react";
import { readNoteLines } from "./planner-notepad";
import { notebookFolder } from "@/lib/notebook";
import { boardPreferenceKey, boardTabOptionsKey, defaultBoardAccent } from "@/lib/sketchboard";

const isBoardAccent=(value:unknown):value is string=>typeof value==="string" && /^#[0-9a-f]{6}$/i.test(value);

export function notebookTitle(key: string, value: string) {
  if (notebookFolder(key))
    return readNoteLines(value)[0]?.text.trim() || "Unbenannte Notiz";
  const [period, date] = key.includes(":") ? key.split(":") : ["day", key];
  return `${period === "week" ? "Woche" : period === "month" ? "Monat" : period === "year" ? "Jahr" : "Tag"} · ${date.split("-").reverse().join(".")}`;
}

export default function NotebookNavigation({
  selectionMode,
  selectedNotes,
  onSelectNote,
  onMoveNotes,
  values,
  titles,
  onRename,
  pinned,
  tabs,
  active,
  map,
  setMap,
  onOpen,
  onClose,
  onCreate,
  onSettings,
}: {
  selectionMode: boolean;
  selectedNotes: string[];
  onSelectNote: (key: string) => void;
  onMoveNotes: (keys: string[], before: string) => void;
  values: Record<string, string>;
  titles: Record<string,{title?:string;kind?:string}>;
  onRename: (key:string,title:string) => void;
  pinned: string;
  tabs: string[];
  active: string;
  map: string | null;
  setMap: Dispatch<SetStateAction<string | null>>;
  onOpen: (key: string) => void;
  onClose: (key: string) => void;
  onCreate: (folder?: string) => void;
  onSettings: (key: string) => void;
}) {
  const [renaming,setRenaming] = useState<string|null>(null);
  const tabIcon=(key:string)=>titles[key]?.kind==="journal" ? BookOpen
    : /^(week|month|day|year):/.test(key) ? CalendarDays : FileText;
  const titleFor = (key:string) => titles[key]?.kind==="journal" ? "Tagebuch" : titles[key]?.title || notebookTitle(key, values[key] || "");
  const [maps, setMaps] = useState<
    { id: string; title: string; color: string }[]
  >([]);
  const [boardColors,setBoardColors]=useState<{general?:string;tabs:Record<string,string>}>({tabs:{}});
  const [sizeTab, setSizeTab] = useState<string | null>(null);
  const [size, setSize] = useState(320);
  const resizeSession = useRef<AbortController | null>(null);
  useEffect(() => () => resizeSession.current?.abort(), []);
  useEffect(() => {
    const reload = () => {
      try {
        const next=JSON.parse(localStorage.getItem("notebook-lifemaps") || "[]") as typeof maps;
        setMaps(next);
        setMap(current=>current && next.some(item=>item.id===current)?current:null);
      } catch {}
    };
    reload();
    const reloadColors=()=>{
      try {
        const general=JSON.parse(localStorage.getItem(boardPreferenceKey)||"{}")?.accent;
        const options=JSON.parse(localStorage.getItem(boardTabOptionsKey)||"{}");
        const tabs=Object.fromEntries(Object.entries(options ?? {}).flatMap(([id,settings])=>{
          const accent=(settings as {accent?:unknown} | null)?.accent;
          return isBoardAccent(accent)?[[id,accent]]:[];
        }));
        setBoardColors({general:isBoardAccent(general)?general:undefined,tabs});
      }catch{}
    };
    reloadColors();
    const onStorage=(event:StorageEvent)=>{
      if(event.key==="notebook-lifemaps")reload();
      if(event.key===boardPreferenceKey || event.key===boardTabOptionsKey)reloadColors();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [setMap]);
  const typeOf = (key: string) => (key.startsWith("map:") ? "map" : "note");
  const applyHeight = (key: string) => {
    const panel = document.querySelector<HTMLElement>(".calendar-bottom-notes");
    if (!panel) return;
    const saved = Number(
      localStorage.getItem("notepad-height:" + key) ||
        localStorage.getItem("notepad-height:" + typeOf(key)) ||
        localStorage.getItem("notepad-height:all"),
    );
    panel.style.height = saved
      ? Math.min(saved, window.parent.innerHeight * 0.85) + "px"
      : "";
    panel.toggleAttribute("data-custom-height", Boolean(saved));
  };
  useEffect(() => {
    applyHeight(map ? "map:" + map : active);
  }, [active, map]);
  const beginSize = (key: string) => {
    setSizeTab(key);
    setSize(
      document.querySelector(".calendar-bottom-notes")?.getBoundingClientRect()
        .height ?? 320,
    );
  };
  return (
    <>
      <div
        className="notebook-tabs"
        aria-label="Offene Notizen"
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("application/x-lifemap-tab"))
            e.preventDefault();
        }}
        onDrop={(e) => {
          try {
            const item = JSON.parse(
              e.dataTransfer.getData("application/x-lifemap-tab"),
            );
            if (
              typeof item.title !== "string" ||
              !/^(main|[a-f0-9-]{36})$/.test(item.id)
            )
              return;
            e.preventDefault();
            const next = [
              ...maps.filter((t) => t.id !== item.id),
              {
                id: item.id,
                title: item.title,
                color: /^#[a-f0-9]{6}$/i.test(item.color)
                  ? item.color
                  : "#9360c9",
              },
            ];
            setMaps(next);
            localStorage.setItem("notebook-lifemaps", JSON.stringify(next));
            setMap(item.id);
          } catch {}
        }}
      >
        {tabs.map((key) => {
          const Icon=tabIcon(key);
          return <div
            className="notebook-tab"
            data-kind={titles[key]?.kind}
            key={key}
            data-active={(!map && active === key) || undefined}
            data-selected={selectedNotes.includes(key) || undefined}
            data-task-id={key!==pinned?`note-tab:${key}`:undefined}
            draggable={!!notebookFolder(key)}
            onDragStart={(e) => {
              e.dataTransfer.setData("application/x-lifemap-note-order", key);
            }}
            onDragOver={(e) => {
              if (
                e.dataTransfer.types.includes(
                  "application/x-lifemap-note-order",
                )
              )
                e.preventDefault();
            }}
            onDrop={(e) => {
              const source = e.dataTransfer.getData(
                "application/x-lifemap-note-order",
              );
              if (!source || !tabs.includes(source)) return;
              e.preventDefault();
              e.stopPropagation();
              const moving = selectedNotes.includes(source)
                ? tabs.filter((item) => selectedNotes.includes(item))
                : [source];
              if (!moving.includes(key)) onMoveNotes(moving, key);
            }}
            onContextMenu={(e) => {
              if(e.currentTarget.classList.contains("group-selected"))return;
              e.preventDefault();
              onSettings(key);
            }}
          >
            {renaming===key ? <input autoFocus className="notebook-tab-name" aria-label="Tab umbenennen"
              defaultValue={titleFor(key)} maxLength={120}
              onFocus={event=>event.currentTarget.select()}
              onBlur={event=>{
                const name=event.currentTarget.value.trim();
                if(name && name!==titleFor(key))onRename(key,name);
                setRenaming(null);
              }}
              onKeyDown={event=>{
                if(event.key==="Escape"){event.stopPropagation();setRenaming(null);}
                if(event.key==="Enter" && !event.nativeEvent.isComposing){event.preventDefault();event.currentTarget.blur();}
              }}/> : <button
              type="button"
              aria-current={!map && active === key ? "page" : undefined}
              onDoubleClick={()=>{if(titles[key]?.kind!=="journal")setRenaming(key);}}
              onClick={() => {
                if (selectionMode && notebookFolder(key)) {
                  onSelectNote(key);
                  return;
                }
                setMap(null);
                onOpen(key);
              }}
            >
              <Icon size={14} aria-hidden="true"/>
              <span>{titleFor(key)}</span>
            </button>}
            {key !== pinned && (
              <button
                type="button"
                aria-label={`${titleFor(key)} schließen`}
                onClick={() => onClose(key)}
              >
                <X size={13} />
              </button>
            )}
          </div>
        })}
        {maps.map((item) => (
          <div
            className="notebook-tab notebook-map-tab"
            style={{"--map-accent":boardColors.tabs[item.id] ?? boardColors.general ?? (isBoardAccent(item.color)?item.color:defaultBoardAccent)} as React.CSSProperties}
            key={item.id}
            data-active={map === item.id || undefined}
            onContextMenu={(e) => {
              e.preventDefault();
              beginSize("map:" + item.id);
            }}
          >
            <button
              type="button"
              aria-current={map===item.id?"page":undefined}
              onClick={() => setMap(item.id)}
              onDoubleClick={() =>
                window.top?.location.assign(
                  "/lifemap/board?tab=" + encodeURIComponent(item.id),
                )
              }
            >
              <Map size={14} aria-hidden="true"/>
              <span>{item.title}</span>
            </button>
            <button
              type="button"
              aria-label={item.title + " entfernen"}
              onClick={() => {
                const next = maps.filter((m) => m.id !== item.id);
                setMaps(next);
                localStorage.setItem("notebook-lifemaps", JSON.stringify(next));
                if (map === item.id) setMap(null);
              }}
            >
              <X size={13} />
            </button>
          </div>
        ))}
        <button
          type="button"
          className="notebook-new-tab"
          aria-label="Neue Notiz"
          onClick={() => onCreate()}
        >
          <Plus size={16} />
        </button>
      </div>
      <button
        className="notepad-size-grip"
        type="button"
        aria-label="Notepad-Höhe ziehen"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          const panel = e.currentTarget.closest<HTMLElement>(".calendar-bottom-notes");
          if (!panel) return;
          e.preventDefault();
          e.stopPropagation();
          resizeSession.current?.abort();
          const session = new AbortController();
          resizeSession.current = session;
          const options = { signal: session.signal, capture: true };
          const {screenY, pointerId} = e;
          const originalHeight = panel.getBoundingClientRect().height;
          const key = map ? "map:" + map : active;
          let changed = false;
          window.addEventListener("pointermove", event => {
            if(event.pointerId!==pointerId || (!changed && Math.abs(screenY-event.screenY)<3))return;
            const next = Math.max(150, Math.min(window.parent.innerHeight * 0.85, originalHeight + screenY - event.screenY));
            panel.setAttribute("data-custom-height", "");
            panel.style.height = next + "px";
            setSize(next);
            changed = true;
          },options);
          window.addEventListener("pointerup", event => {
            if(event.pointerId!==pointerId)return;
            session.abort();
            if(changed)setSizeTab(key);
          },options);
          const cancel = () => {
            session.abort();
            applyHeight(key);
          };
          window.addEventListener("pointercancel",cancel,options);
          window.addEventListener("blur",cancel,options);
          e.currentTarget.setPointerCapture(pointerId);
        }}
      />
      {sizeTab && (
        <div className="notepad-size-options" onPointerDown={event=>event.stopPropagation()} onClick={event=>event.stopPropagation()}>
          <span>Notepad-Größe speichern</span>
          {[
            ["Dieser Tab", sizeTab],
            ["Alle dieser Art", typeOf(sizeTab)],
            ["Alle Tabs", "all"],
          ].map(([title, key]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                if (key === "all" || key === typeOf(sizeTab))
                  for (const k of Object.keys(localStorage)) {
                    if (
                      k.startsWith("notepad-height:") &&
                      (key === "all" ||
                        (k.startsWith("notepad-height:map:") ===
                          (key === "map") &&
                          ![
                            "notepad-height:all",
                            "notepad-height:note",
                            "notepad-height:map",
                          ].includes(k)))
                    )
                      localStorage.removeItem(k);
                  }
                localStorage.setItem("notepad-height:" + key, String(size));
                applyHeight(sizeTab);
                setSizeTab(null);
              }}
            >
              {title}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              applyHeight(map ? "map:" + map : active);
              setSizeTab(null);
            }}
          >
            Abbrechen
          </button>
        </div>
      )}
      {map && (
        <iframe
          className="notebook-map-frame"
          title="LifeMap im Notepad"
          src={"/lifemap/board?notebookEmbed=1&tab=" + encodeURIComponent(map)}
        />
      )}
    </>
  );
}
