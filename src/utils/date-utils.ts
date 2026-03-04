import { DateTime, Interval } from "luxon";
import { WorkCenter } from "../reflow/types";

export const toUtc = (value: string | Date | DateTime): DateTime =>
  value instanceof DateTime
    ? value.toUTC()
    : typeof value === "string"
      ? DateTime.fromISO(value, { zone: "utc" })
      : DateTime.fromJSDate(value, { zone: "utc" });

export const iso = (dt: DateTime): string => dt.toUTC().toISO();

export const minutesBetween = (start: DateTime, end: DateTime): number =>
  Math.max(0, end.diff(start, "minutes").minutes);

export type ShiftWindow = {
  start: DateTime;
  end: DateTime;
};

const weekdayFromLuxon = (dt: DateTime): number => {
  // Luxon: Monday = 1 ... Sunday = 7; spec: Sunday = 0
  return dt.weekday === 7 ? 0 : dt.weekday;
};

export const findNextShiftWindow = (
  dt: DateTime,
  workCenter: WorkCenter
): ShiftWindow | null => {
  const base = dt.toUTC();
  for (let offset = 0; offset < 8; offset++) {
    const day = base.plus({ days: offset });
    const candidates = workCenter.data.shifts
      .filter((s) => s.dayOfWeek === weekdayFromLuxon(day))
      .map((s) => {
        const start = day.set({
          hour: s.startHour,
          minute: 0,
          second: 0,
          millisecond: 0,
        });
        const end = day.set({
          hour: s.endHour,
          minute: 0,
          second: 0,
          millisecond: 0,
        });
        return { start, end };
      })
      .filter((w) => w.end > base);

    if (candidates.length === 0) continue;
    const sorted = candidates.sort((a, b) => a.start.toMillis() - b.start.toMillis());
    const firstAfterNow = sorted.find((w) => w.start >= base);
    if (firstAfterNow) return firstAfterNow;
    // If already inside a shift for the day, return that window
    const inShift = sorted.find((w) => base >= w.start && base < w.end);
    if (inShift) return inShift;
  }
  return null;
};

export const isWithinMaintenance = (
  dt: DateTime,
  workCenter: WorkCenter
): { blocked: boolean; until?: DateTime } => {
  for (const window of workCenter.data.maintenanceWindows) {
    const start = toUtc(window.startDate);
    const end = toUtc(window.endDate);
    if (dt >= start && dt < end) {
      return { blocked: true, until: end };
    }
  }
  return { blocked: false };
};

export const nextMaintenanceStart = (
  dt: DateTime,
  workCenter: WorkCenter
): DateTime | null => {
  const upcoming = workCenter.data.maintenanceWindows
    .map((w) => toUtc(w.startDate))
    .filter((start) => start > dt)
    .sort((a, b) => a.toMillis() - b.toMillis());
  return upcoming[0] ?? null;
};

export const overlaps = (aStart: DateTime, aEnd: DateTime, bStart: DateTime, bEnd: DateTime) =>
  Interval.fromDateTimes(aStart, aEnd).overlaps(Interval.fromDateTimes(bStart, bEnd));
