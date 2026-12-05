export interface OpeningHoursDayObj {
  open?: string;
  close?: string;
  isOpen?: boolean;
  closed?: boolean;
}

export type RawOpeningHours = Record<string, OpeningHoursDayObj | string | null> | null | undefined;

export const OPENING_DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type ShortDayKey = (typeof OPENING_DAY_KEYS)[number];

export const FULL_DAY_MAP: Record<ShortDayKey, string> = {
  mon: "monday",
  tue: "tuesday",
  wed: "wednesday",
  thu: "thursday",
  fri: "friday",
  sat: "saturday",
  sun: "sunday",
};

export const DAY_DISPLAY_LABEL: Record<ShortDayKey, string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};

export interface NormalizedDaySchedule {
  key: ShortDayKey;
  label: string;
  closed: boolean;
  open: string;
  close: string;
  displayText: string;
}

export function normalizeOpeningHours(hours: RawOpeningHours): NormalizedDaySchedule[] {
  const record = hours && typeof hours === "object" ? hours : {};

  return OPENING_DAY_KEYS.map((key) => {
    const raw = record[key] ?? record[FULL_DAY_MAP[key]];
    const label = DAY_DISPLAY_LABEL[key];

    if (raw == null) {
      return { key, label, closed: true, open: "11:00", close: "22:00", displayText: "Closed" };
    }

    if (typeof raw === "string") {
      const trimmed = raw.trim();
      if (!trimmed || trimmed.toLowerCase() === "closed") {
        return { key, label, closed: true, open: "11:00", close: "22:00", displayText: "Closed" };
      }
      const firstRange = trimmed.split(",")[0]?.trim() ?? "";
      const [start = "11:00", end = "22:00"] = firstRange.split("-").map((p) => p.trim());
      const formatted = trimmed
        .split(",")
        .map((r) => r.trim().replace("-", " – "))
        .join(", ");
      return {
        key,
        label,
        closed: false,
        open: /^\d{2}:\d{2}$/.test(start) ? start : "11:00",
        close: /^\d{2}:\d{2}$/.test(end) ? end : "22:00",
        displayText: formatted,
      };
    }

    if (typeof raw === "object") {
      const obj = raw as OpeningHoursDayObj;
      const isClosed = obj.closed === true || obj.isOpen === false;
      const open = obj.open ?? "11:00";
      const close = obj.close ?? "22:00";
      return {
        key,
        label,
        closed: isClosed,
        open,
        close,
        displayText: isClosed ? "Closed" : `${open} – ${close}`,
      };
    }

    return { key, label, closed: true, open: "11:00", close: "22:00", displayText: "Closed" };
  });
}

export function toOpeningHoursRecord(schedule: NormalizedDaySchedule[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (const day of schedule) {
    result[day.key] = day.closed ? "closed" : `${day.open}-${day.close}`;
  }
  return result;
}

export function createDefaultOpeningHours(): Record<string, string> {
  return {
    mon: "11:00-22:00",
    tue: "11:00-22:00",
    wed: "11:00-22:00",
    thu: "11:00-22:00",
    fri: "11:00-23:00",
    sat: "11:00-23:00",
    sun: "11:00-22:00",
  };
}
