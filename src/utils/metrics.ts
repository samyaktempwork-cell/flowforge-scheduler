import { ChangeRecord, ScheduledWorkOrder } from "../domain/models";
import { minutesBetween } from "./date-utils";

export interface OptimizationMetrics {
  totalDelayMinutes: number;
  makespanMinutes: number;
  avgCenterUtilization: number;
}

/**
 * Calculate simple optimization metrics for a schedule result.
 */
export const calculateMetrics = (
  scheduledOrders: ScheduledWorkOrder[],
  changes: ChangeRecord[]
): OptimizationMetrics => {
  if (scheduledOrders.length === 0) {
    return { totalDelayMinutes: 0, makespanMinutes: 0, avgCenterUtilization: 0 };
  }

  const totalDelayMinutes = changes
    .map((c) => Math.max(0, c.deltaMinutes))
    .reduce((a, b) => a + b, 0);

  const starts = scheduledOrders.map((o) => o.scheduledStart);
  const ends = scheduledOrders.map((o) => o.scheduledEnd);
  const firstStart = starts[0]!;
  const firstEnd = ends[0]!;
  const makespanMinutes = minutesBetween(
    starts.reduce((min, dt) => (dt < min ? dt : min), firstStart),
    ends.reduce((max, dt) => (dt > max ? dt : max), firstEnd)
  );

  const byCenter: Record<
    string,
    { workMinutes: number; spanMinutes: number }
  > = {};
  scheduledOrders.forEach((o) => {
    const center = o.workOrder.workCenterId;
    const workMinutes = o.segments
      .filter((s) => s.type !== "pause")
      .reduce((sum, s) => sum + minutesBetween(s.start, s.end), 0);
    const span = minutesBetween(o.scheduledStart, o.scheduledEnd);
    if (!byCenter[center]) byCenter[center] = { workMinutes: 0, spanMinutes: 0 };
    byCenter[center].workMinutes += workMinutes;
    byCenter[center].spanMinutes += span;
  });

  const utilValues = Object.values(byCenter).map((c) =>
    c.spanMinutes === 0 ? 0 : c.workMinutes / c.spanMinutes
  );
  const avgCenterUtilization =
    utilValues.length === 0
      ? 0
      : utilValues.reduce((a, b) => a + b, 0) / utilValues.length;

  return { totalDelayMinutes, makespanMinutes, avgCenterUtilization };
};
