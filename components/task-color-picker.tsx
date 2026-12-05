"use client";

import { useState } from "react";
import { ChevronLeft } from "lucide-react";
import {
  TASK_COLORS,
  TASK_COLOR_FAMILIES,
  taskColorFamily,
  taskColorShortcut,
  taskColorStyle,
  taskColorVariants,
  type TaskColor,
  type TaskColorFamily,
} from "@/lib/task-colors";

export default function ColorPicker({
  value,
  onChange,
  label = "Farbe",
  expandable = false,
}: {
  value?: TaskColor;
  onChange: (color: TaskColor) => void;
  label?: string;
  expandable?: boolean;
}) {
  const [opened, setOpened] = useState<TaskColorFamily | null>(null);
  const family = expandable && opened === taskColorFamily(value) ? opened : null;
  const colors = family ? taskColorVariants(family) : TASK_COLOR_FAMILIES;
  return (
    <fieldset className="color-picker" data-expanded={family || undefined}>
      <legend>{label}</legend>
      {colors.map(color => {
        const shortcut = taskColorShortcut(color);
        const description = TASK_COLORS[color];
        const toggle = expandable && !color.includes("-");
        return (
          <button
            key={color}
            type="button"
            className={`color-swatch color-${color}`}
            style={taskColorStyle(color)}
            aria-label={description}
            aria-pressed={(value || "green") === color}
            aria-expanded={toggle ? family === color : undefined}
            title={family === color ? `${description} · Zur Grundpalette` : shortcut ? `${description} · ${shortcut}` : description}
            data-shortcut={shortcut && `Taste ${shortcut} · außerhalb der Texteingabe`}
            onClick={() => {
              if (family === color) {
                setOpened(null);
                return;
              }
              onChange(color);
              if (toggle) setOpened(taskColorFamily(color));
            }}
          >
            {family === color ? <ChevronLeft size={15} aria-hidden="true"/> :
              shortcut && <span className="color-swatch-number" aria-hidden="true">{shortcut}</span>}
          </button>
        );
      })}
    </fieldset>
  );
}
