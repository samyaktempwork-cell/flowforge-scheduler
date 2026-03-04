import { DateTime, Interval } from "luxon";
import { WorkCenter } from "../domain/models";

/** Convert a string/Date/DateTime to UTC DateTime. */
export const toUtc = (value: string | Date | DateTime): DateTime =>
  value instanceof DateTime
    ? value.toUTC()
    : typeof value === "string"
      ? DateTime.fromISO(value, { zone: "utc" })
      : DateTime.fromJSDate(value, { zone: "utc" });

/** Serialize a DateTime to ISO string in UTC. */
export const iso = (dt: DateTime): string => dt.toUTC().toISO() ?? dt.toUTC().toISO({ suppressMilliseconds: false }) ?? "";

/** Safe minute difference helper (never negative). */
export const minutesBetween = (start: DateTime, end: DateTime): number =>
  Math.max(0, end.diff(start, "minutes").minutes);

export type ConcreteShiftWindow = {
  start: DateTime;
  end: DateTime;
};

const weekdayFromLuxon = (dt: DateTime): number => (dt.weekday === 7 ? 0 : dt.weekday);

/**
 * Resolve the next shift window for a center, handling cross‑midnight shifts.
 * The returned window boundaries are always in UTC.
 */
export const findNextShiftWindow = (
  dt: DateTime,
  workCenter: WorkCenter
): ConcreteShiftWindow | null => {
  const zone = workCenter.timeZone ?? "utc";
  const base = dt.setZone(zone).startOf("minute");

  // If we're in the tail of a cross-midnight shift that started yesterday, return that window.
  const yesterday = base.minus({ days: 1 });
  const crossFromYesterday = workCenter.shifts
    .filter((s) => s.startHour > s.endHour)
    .filter((s) => weekdayFromLuxon(yesterday) === s.dayOfWeek)
    .map((s) => {
      const start = yesterday.set({ hour: s.startHour, minute: 0, second: 0, millisecond: 0 });
      const end = yesterday.plus({ days: 1 }).set({ hour: s.endHour, minute: 0, second: 0, millisecond: 0 });
      return { start: start.toUTC(), end: end.toUTC() };
    })
    .find((w) => base.toUTC() >= w.start && base.toUTC() < w.end);
  if (crossFromYesterday) return crossFromYesterday;

  for (let offset = 0; offset < 8; offset++) {
    const day = base.plus({ days: offset });
    const candidates = workCenter.shifts
      .filter((s) => s.dayOfWeek === weekdayFromLuxon(day))
      .map((s) => {
        const startLocal = day.set({ hour: s.startHour, minute: 0, second: 0, millisecond: 0 });
        let endLocal = day.set({ hour: s.endHour, minute: 0, second: 0, millisecond: 0 });
        if (endLocal <= startLocal) {
          endLocal = endLocal.plus({ days: 1 }); // cross‑midnight
        }
        return { start: startLocal.toUTC(), end: endLocal.toUTC() };
      })
      .filter((w) => w.end > base.toUTC());

    if (candidates.length === 0) continue;
    const sorted = candidates.sort((a, b) => a.start.toMillis() - b.start.toMillis());
    const firstAfterNow = sorted.find((w) => w.start >= base.toUTC());
    if (firstAfterNow) return firstAfterNow;
    const inShift = sorted.find((w) => base.toUTC() >= w.start && base.toUTC() < w.end);
    if (inShift) return inShift;
  }
  return null;
};

/**
 * Check whether a timestamp is blocked by maintenance on a center.
 */
export const isWithinMaintenance = (
  dt: DateTime,
  workCenter: WorkCenter
): { blocked: boolean; until?: DateTime } => {
  for (const window of workCenter.maintenanceWindows) {
    const start = toUtc(window.startDate);
    const end = toUtc(window.endDate);
    if (dt >= start && dt < end) {
      return { blocked: true, until: end };
    }
  }
  return { blocked: false };
};

/**
 * Find the next maintenance start after the given time, if any.
 */
export const nextMaintenanceStart = (
  dt: DateTime,
  workCenter: WorkCenter
): DateTime | null => {
  const upcoming = workCenter.maintenanceWindows
    .map((w) => toUtc(w.startDate))
    .filter((start) => start > dt)
    .sort((a, b) => a.toMillis() - b.toMillis());
  return upcoming[0] ?? null;
};

/** Determine whether two intervals overlap. */
export const overlaps = (aStart: DateTime, aEnd: DateTime, bStart: DateTime, bEnd: DateTime) =>
  Interval.fromDateTimes(aStart, aEnd).overlaps(Interval.fromDateTimes(bStart, bEnd));
