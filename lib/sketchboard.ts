import type { Node, Edge, Viewport } from "@xyflow/react";
export const boardPreferenceKey = "lifemap-board-tools";
export const boardTabOptionsKey = "lifemap-tab-options";
export const defaultBoardAccent = "#426a51";
export const connectionWeight = 1.85;
export const maximumBoardZoom = 8;
export const minimumBoardZoom = 0.000001;
export const minimumInteractiveZoom = 0.00001;

export const shapeKinds = [
  "rectangle",
  "rounded",
  "ellipse",
  "circle",
  "diamond",
  "text",
  "sticky",
  "folder",
  "jump-anchor",
  "connection-anchor",
  "image",
  "media",
  "symbol",
  "polygon",
  "ink",
] as const;
export type ShapeKind = (typeof shapeKinds)[number];
export type UnderlineStyle = "solid" | "wavy" | "dashed" | "double";
export type BoardJump = {
  id: string;
  label: string;
  tab: string;
  node?: string;
  group?: string;
  sourceGroup?: string;
  size?: number;
  sourceOffset?: { x: number; y: number };
  point?: { x: number; y: number };
};
export type BoardComment = { id: string; text: string; createdAt: string };
export type ArchivedBoard = { id: string; title: string; archivedAt: string };

export type ShapeData = {
  comments?: BoardComment[];
  representGroup?: string;
  jumps?: BoardJump[];
  group?: string;
  curved?: boolean;
  rotation?: number;
  media?: {
    kind: "video" | "document" | "link" | "audio";
    url: string;
    name: string;
  };
  textBackground?: string;
  kind: ShapeKind;
  text: string;
  fill: string;
  stroke: string;
  strokeWidth: number;
  borderStyle?: UnderlineStyle;
  radius: number;
  opacity?: number;
  paper?: "plain" | "lines" | "grid";
  stickyStyle?:
    | "pin"
    | "spiral"
    | "stack"
    | "heart"
    | "clip"
    | "punched"
    | "scallop"
    | "frame"
    | "circle";
  stickyMask?: string;
  inkStyle?: string;
  color: string;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  underline?: boolean;
  underlineStyle?: UnderlineStyle;
  align: "left" | "center" | "right";
  font?: string;
  image?: string;
  points?: [number, number][];
};
export const boardFonts = [
  "System",
  "Arial",
  "Georgia",
  "Verdana",
  "Consolas",
  "Cambria",
  "Trebuchet MS",
  "Times New Roman",
  "Courier New",
  "Segoe UI",
];
export const validPoints = (points: unknown): points is [number, number][] =>
  Array.isArray(points) &&
  points.length >= 2 &&
  points.length <= 1500 &&
  points.every(
    (p) =>
      Array.isArray(p) &&
      p.length === 2 &&
      p.every((v) => number(v, -200, 300)),
  );
export const validPicture = (src: unknown): src is string =>
  typeof src === "string" &&
  src.length <= 900_000 &&
  /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+=*$/.test(src);
export function validMedia(
  value: unknown,
): value is NonNullable<ShapeData["media"]> {
  if (!value || typeof value !== "object") return false;
  const { kind, url, name } = value as NonNullable<ShapeData["media"]>;
  if (
    !["video", "document", "link", "audio"].includes(kind) ||
    typeof url !== "string" ||
    typeof name !== "string" ||
    name.length > 255
  )
    return false;
  if (kind === "link" && url === "https://") return true;
  if (url.startsWith("data:"))
    return (
      url.length <= 6_000_000 &&
      (kind === "video"
        ? /^data:video\/(mp4|webm);base64,[A-Za-z0-9+/]+=*$/.test(url)
        : kind === "audio"
          ? /^data:audio\/(mpeg|mp3|mp4|x-m4a|aac|wav|wave|x-wav|ogg|opus|webm|flac|x-flac);base64,[A-Za-z0-9+/]+=*$/.test(
              url,
            )
          : kind === "document" &&
            /^data:application\/(pdf|octet-stream);base64,[A-Za-z0-9+/]+=*$/.test(
              url,
            ))
    );
  try {
    return (
      url.length <= 2048 && ["https:", "http:"].includes(new URL(url).protocol)
    );
  } catch {
    return false;
  }
}
export type LineLabel = {
  underlineStyle?: UnderlineStyle;
  text: string;
  size: number;
  angle: number;
  color: string;
  background: string;
  font: string;
  bold: boolean;
  italic: boolean;
};
export const emptyLineLabel: LineLabel = {
  text: "",
  size: 12,
  angle: 0,
  color: "#29352f",
  background: "transparent",
  font: "System",
  bold: false,
  italic: false,
};
export type ShapeNode = Node<ShapeData, "shape">;
export type Board = {
  version: 1;
  nodes: ShapeNode[];
  edges: Edge[];
  viewport: Viewport;
  grid: boolean;
};
export const palette = [
  "#e9ddfa",
  "#fbe0e8",
  "#ffe4cd",
  "#fff0b8",
  "#dff0e2",
  "#dcecff",
  "#dce0fa",
  "#d6f1f1",
  "#ffffff",
];
export function emptyBoard(): Board {
  return {
    version: 1,
    nodes: [],
    edges: [],
    viewport: { x: 0, y: 0, zoom: 1 },
    grid: false,
  };
}
export function newShape(
  kind: ShapeKind,
  x: number,
  y: number,
  fill = palette[0],
  width = kind === "sticky" ? 240 : 220,
  height = kind === "text" ? 80 : kind === "sticky" ? 220 : 140,
): ShapeNode {
  return {
    id: crypto.randomUUID(),
    type: "shape",
    position: { x, y },
    width,
    height,
    style: { width, height },
    data: {
      kind,
      text: "",
      fill:
        kind === "text" ? "transparent" : kind === "sticky" ? palette[3] : fill,
      stroke: kind === "text" || kind === "sticky" ? "transparent" : "#a58bc7",
      strokeWidth: 1.5,
      radius: kind === "rounded" ? 24 : kind === "sticky" ? 6 : 0,
      color: "#29352f",
      fontSize: 24,
      bold: false,
      italic: false,
      align: kind === "sticky" || kind === "text" ? "left" : "center",
    },
  };
}
const number = (v: unknown, min: number, max: number) =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
const color = (v: unknown) =>
  typeof v === "string" && (/^#[0-9a-f]{6}$/i.test(v) || v === "transparent");
const id = (v: unknown) => typeof v === "string" && /^[\w-]{1,100}$/.test(v);
/** Whitelist persisted fields: never restore arbitrary HTML, CSS, handlers or URLs. */
export function validateBoard(input: unknown): Board {
  const b = input as Board;
  if (
    !b ||
    b.version !== 1 ||
    !Array.isArray(b.nodes) ||
    !Array.isArray(b.edges) ||
    b.nodes.length > 3000 ||
    b.edges.length > 6000 ||
    typeof b.grid !== "boolean" ||
    !b.viewport ||
    !number(b.viewport.x, -1e7, 1e7) ||
    !number(b.viewport.y, -1e7, 1e7) ||
    !number(b.viewport.zoom, minimumBoardZoom, maximumBoardZoom)
  )
    throw new Error("Ungültige Zeichenfläche.");
  const ids = new Set<string>();
  const nodes = b.nodes.map((n) => {
    const d = n?.data;
    if (
      !n ||
      !id(n.id) ||
      ids.has(n.id) ||
      n.type !== "shape" ||
      !n.position ||
      !number(n.position.x, -1e12, 1e12) ||
      !number(n.position.y, -1e12, 1e12) ||
      !number(n.width, 10, 1e10) ||
      !number(n.height, 10, 1e10) ||
      !d ||
      !shapeKinds.includes(d.kind) ||
      typeof d.text !== "string" ||
      d.text.length > 50000 ||
      !color(d.fill) ||
      !color(d.stroke) ||
      !color(d.color) ||
      !number(d.strokeWidth, 0, 1e9) ||
      !number(d.radius, 0, 1e9) ||
      !number(d.fontSize, 2, 1e9) ||
      typeof d.bold !== "boolean" ||
      typeof d.italic !== "boolean" ||
      !["left", "center", "right"].includes(d.align)
    )
      throw new Error("Ungültiges Element.");
    ids.add(n.id);
    return {
      id: n.id,
      type: "shape" as const,
      position: { x: n.position.x, y: n.position.y },
      width: n.width,
      height: n.height,
      style: { width: n.width, height: n.height },
      zIndex: number(n.zIndex, -100000, 100000) ? n.zIndex : 0,
      data: {
        kind: d.kind,
        ...([
          "pin",
          "spiral",
          "stack",
          "heart",
          "clip",
          "punched",
          "scallop",
          "frame",
          "circle",
        ].includes(d.stickyStyle ?? "")
          ? { stickyStyle: d.stickyStyle }
          : {}),
        ...(validPicture(d.stickyMask) ? { stickyMask: d.stickyMask } : {}),
        ...(typeof d.group === "string" && id(d.group)
          ? { group: d.group }
          : {}),
        ...(["plain", "lines", "grid"].includes(d.paper ?? "")
          ? { paper: d.paper }
          : {}),
        text: d.text,
        ...(Array.isArray(d.comments) ? {
          comments:d.comments.slice(0,50).flatMap(comment=>{
            if (!comment || typeof comment.id!=="string" || !id(comment.id) ||
              typeof comment.text!=="string" || !comment.text.trim() || comment.text.length>2000 ||
              typeof comment.createdAt!=="string" || !Number.isFinite(Date.parse(comment.createdAt))) return [];
            const {id:commentId,text,createdAt}=comment;
            return [{id:commentId,text:text.trim(),createdAt}];
          }),
        } : {}),
        fill: d.fill,
        stroke: d.stroke,
        strokeWidth: d.strokeWidth,
        ...(["solid", "wavy", "dashed", "double"].includes(d.borderStyle ?? "")
          ? { borderStyle: d.borderStyle }
          : {}),
        radius: d.radius,
        ...(typeof d.opacity === "number" && number(d.opacity, 0, 1)
          ? { opacity: d.opacity }
          : {}),
        ...(["pen", "brush", "marker", "felt", "water"].includes(
          d.inkStyle ?? "",
        )
          ? { inkStyle: d.inkStyle }
          : {}),
        color: d.color,
        fontSize: d.fontSize,
        bold: d.bold,
        italic: d.italic,
        ...(d.underline === true ? { underline: true } : {}),
        ...(["solid", "wavy", "dashed", "double"].includes(
          d.underlineStyle ?? "",
        )
          ? { underlineStyle: d.underlineStyle }
          : {}),
        align: d.align,
        ...(color(d.textBackground)
          ? { textBackground: d.textBackground }
          : {}),
        ...(d.font && boardFonts.includes(d.font) ? { font: d.font } : {}),
        ...(validPicture(d.image) ? { image: d.image } : {}),
        ...(validMedia(d.media) ? { media: d.media } : {}),
        ...(validPoints(d.points) ? { points: d.points } : {}),
        ...(d.curved === true ? { curved: true } : {}),
        ...(number(d.rotation, -180, 180) ? { rotation: d.rotation } : {}),
        ...(typeof d.representGroup === "string" &&
        d.representGroup.length <= 80
          ? { representGroup: d.representGroup }
          : {}),
        ...(Array.isArray(d.jumps)
          ? {
              jumps: d.jumps.slice(0, 50).flatMap((link) => {
                if (
                  !link ||
                  typeof link.id !== "string" ||
                  typeof link.label !== "string" ||
                  typeof link.tab !== "string" ||
                  !/^(main|[a-f0-9-]{36})$/.test(link.tab)
                )
                  return [];
                const clean: BoardJump = {
                  id: link.id.slice(0, 80),
                  label: link.label.slice(0, 80),
                  tab: link.tab,
                };
                for (const key of ["node", "group", "sourceGroup"] as const)
                  if (typeof link[key] === "string")
                    clean[key] = link[key].slice(0, 80);
                if (
                  number(link.point?.x, -1e10, 1e10) &&
                  number(link.point?.y, -1e10, 1e10)
                )
                  clean.point = { x: link.point!.x, y: link.point!.y };
                if (
                  number(link.sourceOffset?.x, -1e10, 1e10) &&
                  number(link.sourceOffset?.y, -1e10, 1e10)
                )
                  clean.sourceOffset = {
                    x: link.sourceOffset!.x,
                    y: link.sourceOffset!.y,
                  };
                if (number(link.size, 0.6, 2.5)) clean.size = link.size;
                return [clean];
              }),
            }
          : {}),
      },
    };
  });
  const edgeIds = new Set<string>();
  const edges = b.edges.map((e) => {
    if (
      !e ||
      !id(e.id) ||
      edgeIds.has(e.id) ||
      !(
        ids.has(e.source) ||
        (e.source.startsWith("line:") && edgeIds.has(e.source.slice(5)))
      ) ||
      !(
        ids.has(e.target) ||
        (e.target.startsWith("line:") && edgeIds.has(e.target.slice(5)))
      ) ||
      !["default", "straight", "step", "smoothstep"].includes(
        e.type || "default",
      ) ||
      !["top", "right", "bottom", "left"].includes(e.sourceHandle || "") ||
      !["top", "right", "bottom", "left"].includes(e.targetHandle || "") ||
      !color(e.style?.stroke) ||
      !number(e.style?.strokeWidth, 0.00001, 1e9)
    )
      throw new Error("Ungültige Verbindung.");
    edgeIds.add(e.id);
    const rawSource = e.data?.sourceOffset;
    const sourceOffset = number(rawSource, 0, 1) ? rawSource : undefined;
    const rawOffset = e.data?.targetOffset;
    const targetOffset =
      typeof rawOffset === "number" &&
      Number.isFinite(rawOffset) &&
      rawOffset >= 0 &&
      rawOffset <= 1
        ? rawOffset
        : undefined;
    const label = e.data?.caption as Partial<LineLabel> | undefined;
    const caption =
      label && typeof label.text === "string"
        ? {
            text: label.text.slice(0, 160),
            size: number(label.size, 8, 72) ? label.size : 12,
            angle: number(label.angle, -180, 180) ? label.angle : 0,
            color: color(label.color) ? label.color : "#29352f",
            background: color(label.background)
              ? label.background
              : "transparent",
            font: boardFonts.includes(label.font ?? "") ? label.font : "System",
            bold: label.bold === true,
            italic: label.italic === true,
            ...(["solid", "wavy", "dashed", "double"].includes(
              label.underlineStyle ?? "",
            )
              ? { underlineStyle: label.underlineStyle }
              : {}),
          }
        : undefined;
    return {
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle,
      targetHandle: e.targetHandle,
      type: e.type || "default",
      ...(caption || targetOffset !== undefined || sourceOffset !== undefined
        ? {
            data: {
              ...(caption ? { caption } : {}),
              ...(sourceOffset !== undefined ? { sourceOffset } : {}),
              ...(targetOffset !== undefined ? { targetOffset } : {}),
            },
          }
        : {}),
      style: {
        stroke: e.style!.stroke,
        strokeWidth: e.style!.strokeWidth,
        ...(["7 5", "2 5"].includes(String(e.style?.strokeDasharray))
          ? { strokeDasharray: e.style!.strokeDasharray }
          : {}),
      },
      ...(e.markerEnd
        ? {
            markerEnd: {
              type: "arrowclosed" as const,
              color: String(e.style!.stroke),
            },
          }
        : {}),
      ...(e.markerStart
        ? {
            markerStart: {
              type: "arrowclosed" as const,
              color: String(e.style!.stroke),
            },
          }
        : {}),
    };
  });
  return {
    version: 1,
    nodes,
    edges,
    viewport: { ...b.viewport },
    grid: b.grid,
  };
}
export function duplicateSelection(
  nodes: ShapeNode[],
  edges: Edge[],
  offset = 30,
) {
  const mapping = new Map(nodes.map((n) => [n.id, crypto.randomUUID()]));
  const groups = new Map(
    nodes
      .flatMap((n) => (n.data.group ? [n.data.group] : []))
      .map((group) => [group, crypto.randomUUID()]),
  );
  return {
    nodes: nodes.map((n) => ({
      ...n,
      data: {
        ...n.data,
        group: n.data.group ? groups.get(n.data.group) : undefined,
      },
      id: mapping.get(n.id)!,
      position: { x: n.position.x + offset, y: n.position.y + offset },
      selected: true,
    })),
    edges: edges
      .filter((e) => mapping.has(e.source) && mapping.has(e.target))
      .map((e) => ({
        ...e,
        id: crypto.randomUUID(),
        source: mapping.get(e.source)!,
        target: mapping.get(e.target)!,
        selected: false,
      })),
  };
}

// Precision trackpads normally emit fractional pixel deltas. Wheel notches
// use line/page deltas or arrive as multiples of Chromium's pixel step.
export function zoomFromBoardWheel(event: Pick<WheelEvent, "ctrlKey" | "deltaMode" | "deltaX" | "deltaY">): boolean {
  const distance = Math.abs(event.deltaY);
  return event.ctrlKey || (event.deltaX === 0 && distance > 0 &&
    (event.deltaMode !== 0 || (distance % 100 === 0 || distance % 120 === 0)));
}

export function draggedShapeBounds(
  start: {x:number;y:number},
  end: {x:number;y:number},
  kind: ShapeKind,
  zoom: number,
) {
  const minimum = Math.max(10 * zoom, 8);
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const side = Math.max(Math.abs(dx), Math.abs(dy), minimum);
  const width = kind === "circle" ? side : Math.max(Math.abs(dx), minimum);
  const height = kind === "circle" ? side : Math.max(Math.abs(dy), minimum);
  return { x:dx < 0 ? start.x-width : start.x, y:dy < 0 ? start.y-height : start.y, width, height };
}
