import type { CSSProperties } from "react";
import type { CalendarEvent, Todo } from "./types";

export function isExamAppointment(title: string): boolean {
  const words = title.normalize("NFC").toLocaleLowerCase("de-DE").match(/[\p{L}\p{M}]+/gu) ?? [];
  return words.some(word => word.includes("prüfung") || word.startsWith("test") ||
    (/tests?$/.test(word) && !/protests?$/.test(word)));
}

export function taskPriority(todo: Pick<Todo, "title" | "priority">): Todo["priority"] {
  return isExamAppointment(todo.title) ? "high" : todo.priority;
}

export function eventFlag(event: Pick<CalendarEvent, "title" | "originalTitle">) {
  return isExamAppointment(event.title) || isExamAppointment(event.originalTitle ?? "") ? "red" : undefined;
}

const families = {
  green:  { label: "Grün",     hsl: [142, 57, 41] },
  blue:   { label: "Blau",     hsl: [209, 77, 52] },
  purple: { label: "Violett",  hsl: [276, 60, 53] },
  orange: { label: "Orange",   hsl: [29, 86, 51] },
  pink:   { label: "Rosa",     hsl: [332, 72, 57] },
  red:    { label: "Rot",      hsl: [2, 75, 53] },
  yellow: { label: "Gelb",     hsl: [47, 86, 46] },
  teal:   { label: "Türkis",   hsl: [174, 66, 39] },
  indigo: { label: "Indigo",   hsl: [236, 62, 55] },
  slate:  { label: "Schiefer", hsl: [215, 21, 46] },
  mint:   { label: "Minze",    hsl: [158, 66, 48] },
  lime:   { label: "Limette",  hsl: [82, 72, 45] },
  cyan:   { label: "Cyan",     hsl: [190, 81, 43] },
  coral:  { label: "Koralle",  hsl: [13, 80, 60] },
  brown:  { label: "Karamell", hsl: [35, 54, 39] },
  berry:  { label: "Beere",    hsl: [310, 63, 45] },
} as const;

const shades = {
  light:  { label: "Hell",      shift: [0, -9, 20] },
  vivid:  { label: "Leuchtend", shift: [0, 15, 5] },
  deep:   { label: "Dunkel",    shift: [0, 2, -13] },
  warm:   { label: "Wärmer",    shift: [-11, 0, 5] },
  cool:   { label: "Kühler",    shift: [11, 0, 5] },
} as const;

export type TaskColorFamily = keyof typeof families;
type TaskColorShade = keyof typeof shades;
export type TaskColor = TaskColorFamily | `${TaskColorFamily}-${TaskColorShade}`;
export const TASK_COLOR_FAMILIES = Object.keys(families) as TaskColorFamily[];
const shadeKeys = Object.keys(shades) as TaskColorShade[];

export function taskColorFamily(color?: TaskColor): TaskColorFamily {
  const family = color?.split("-")[0];
  return family && Object.hasOwn(families,family) ? family as TaskColorFamily : "green";
}

export function taskColorVariants(family: TaskColorFamily): TaskColor[] {
  return [family, ...shadeKeys.map(shade => `${family}-${shade}` as const)];
}

export const TASK_COLOR_VALUES = TASK_COLOR_FAMILIES.flatMap(taskColorVariants);

export function taskFlag(priority: string) {
  return priority === "high" ? "red" : priority === "medium" ? "yellow" : undefined;
}

export function taskColorNumber(color: TaskColor): string {
  const family=taskColorFamily(color);
  const number=TASK_COLOR_FAMILIES.indexOf(family)+1;
  return color===family ? String(number) : number+"."+taskColorVariants(family).indexOf(color);
}

export function taskColorShortcut(color: TaskColor): string | undefined {
  const index = TASK_COLOR_FAMILIES.findIndex(family => family === color);
  return index < 0 || index > 9 ? undefined : String((index + 1) % 10);
}

export function taskColorForKey(key: string): TaskColorFamily | undefined {
  return /^[0-9]$/.test(key)
    ? TASK_COLOR_FAMILIES[key === "0" ? 9 : Number(key) - 1]
    : undefined;
}

function hslHex(hue: number, saturation: number, lightness: number) {
  const h = ((hue % 360) + 360) % 360;
  const s = Math.min(100, Math.max(0, saturation)) / 100;
  const l = lightness / 100;
  const amount = s * Math.min(l, 1 - l);
  return "#" + [0, 8, 4].map(channel => {
    const k = (channel + h / 30) % 12;
    const value = l - amount * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * value).toString(16).padStart(2, "0");
  }).join("");
}

const swatches = TASK_COLOR_VALUES.map(color => {
  const family = families[taskColorFamily(color)];
  const shade = shades[color.split("-")[1] as TaskColorShade];
  const [hue, saturation, lightness] = family.hsl;
  const [h, s, l] = shade?.shift ?? [0, 0, 0];
  return {
    color,
    label: shade ? `${family.label} · ${shade.label}` : family.label,
    hex: hslHex(hue + h, saturation + s, lightness + l),
  };
});

export const TASK_COLORS = Object.fromEntries(
  swatches.map(({color,label}) => [color,label]),
) as Record<TaskColor, string>;

export const TASK_COLOR_HEX = Object.fromEntries(
  swatches.map(({color,hex}) => [color,hex]),
) as Record<TaskColor, string>;

export function taskColorStyle(color?: TaskColor) {
  return { "--task-pigment": TASK_COLOR_HEX[color ?? "green"] ?? TASK_COLOR_HEX.green } as CSSProperties;
}
