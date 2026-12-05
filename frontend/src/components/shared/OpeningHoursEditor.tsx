"use client";

import { Input } from "@/components/ui/input";
import {
  normalizeOpeningHours,
  toOpeningHoursRecord,
  type NormalizedDaySchedule,
  type RawOpeningHours,
} from "@/lib/opening-hours";

interface OpeningHoursEditorProps {
  value: RawOpeningHours;
  onChange: (next: Record<string, string>) => void;
}

export function OpeningHoursEditor({ value, onChange }: OpeningHoursEditorProps) {
  const days = normalizeOpeningHours(value);

  const updateDay = (index: number, patch: Partial<NormalizedDaySchedule>) => {
    const next = days.map((day, i) => (i === index ? { ...day, ...patch } : day));
    onChange(toOpeningHoursRecord(next));
  };

  return (
    <div className="space-y-2 rounded-xl border border-border/80 bg-muted/20 p-3">
      {days.map((day, idx) => (
        <div
          key={day.key}
          className="grid grid-cols-1 gap-2 rounded-lg border border-border/60 bg-card px-3 py-2 sm:grid-cols-[7.5rem_5.5rem_1fr] sm:items-center"
        >
          <span className="text-xs font-semibold text-foreground">{day.label}</span>
          <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground select-none">
            <input
              type="checkbox"
              checked={!day.closed}
              onChange={(e) => updateDay(idx, { closed: !e.target.checked })}
              className="size-3.5 accent-primary rounded"
            />
            <span className={!day.closed ? "font-semibold text-foreground" : ""}>
              {day.closed ? "Closed" : "Open"}
            </span>
          </label>
          {day.closed ? (
            <span className="text-xs text-muted-foreground">Closed all day</span>
          ) : (
            <div className="flex items-center gap-2">
              <Input
                type="time"
                value={day.open}
                onChange={(e) => updateDay(idx, { open: e.target.value })}
                className="h-8 text-xs font-mono"
              />
              <span className="text-xs text-muted-foreground">to</span>
              <Input
                type="time"
                value={day.close}
                onChange={(e) => updateDay(idx, { close: e.target.value })}
                className="h-8 text-xs font-mono"
              />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
