export const ACTIVE_CAPACITY_STATUSES = ["CONFIRMED", "MODIFIED", "CHECKED_IN"] as const;

const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
const FULL_DAY_KEYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;

const pad = (value: number) => String(value).padStart(2, "0");
const toMinutes = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

/** Returns true if the given YYYY-MM-DD and HH:MM (in Asia/Colombo, UTC+05:30) is in the past. */
export const isPastSlotInColombo = (date: string, time: string, now: Date = new Date()): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return false;
  const slotMoment = new Date(`${date}T${time}:00+05:30`);
  if (Number.isNaN(slotMoment.getTime())) return false;
  return slotMoment <= now;
};

export interface ClosureWindow {
  allDay: boolean;
  startTime: string | null;
  endTime: string | null;
}

export const getMatchingClosure = <T extends ClosureWindow>(closures: T[], time: string): T | undefined => {
  const timeMinutes = toMinutes(time);
  return closures.find((closure) => {
    if (closure.allDay || !closure.startTime || !closure.endTime) return true;
    return timeMinutes >= toMinutes(closure.startTime) && timeMinutes < toMinutes(closure.endTime);
  });
};

export const DEFAULT_TIME_SLOTS = Array.from({ length: 26 }, (_, index) => {
  const minutes = 9 * 60 + index * 30;
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
});

export const getOpeningTimeSlots = (openingHours: unknown, date: string): string[] => {
  if (!openingHours || typeof openingHours !== "object") return DEFAULT_TIME_SLOTS;
  const hoursRecord = openingHours as Record<string, unknown>;
  if (Object.keys(hoursRecord).length === 0) return DEFAULT_TIME_SLOTS;

  const dayIndex = new Date(`${date}T12:00:00.000Z`).getUTCDay();
  const shortKey = DAY_KEYS[dayIndex];
  const fullKey = FULL_DAY_KEYS[dayIndex];
  const value = hoursRecord[shortKey] ?? hoursRecord[fullKey];

  if (value == null) return DEFAULT_TIME_SLOTS;

  // Support object format: { open: "11:00", close: "22:00", closed?: boolean, isOpen?: boolean }
  if (typeof value === "object") {
    const obj = value as { open?: string; close?: string; closed?: boolean; isOpen?: boolean };
    if (obj.closed === true || obj.isOpen === false) return [];
    if (obj.open && obj.close && /^\d{2}:\d{2}$/.test(obj.open) && /^\d{2}:\d{2}$/.test(obj.close)) {
      const slots: string[] = [];
      for (let minutes = toMinutes(obj.open); minutes < toMinutes(obj.close); minutes += 30) {
        slots.push(`${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`);
      }
      return slots.length ? slots : DEFAULT_TIME_SLOTS;
    }
    return DEFAULT_TIME_SLOTS;
  }

  if (typeof value !== "string") return DEFAULT_TIME_SLOTS;
  if (value.trim().toLowerCase() === "closed") return [];

  const slots = new Set<string>();
  for (const range of value.split(",")) {
    const [start, end] = range.trim().split("-");
    if (!/^\d{2}:\d{2}$/.test(start ?? "") || !/^\d{2}:\d{2}$/.test(end ?? "")) continue;
    for (let minutes = toMinutes(start); minutes < toMinutes(end); minutes += 30) {
      slots.add(`${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`);
    }
  }
  return slots.size ? [...slots].sort() : DEFAULT_TIME_SLOTS;
};
