import { overlaps, toUtc } from "../utils/date-utils";
import { ScheduledWorkOrder, WorkOrder } from "../domain/models";
import { findCycle } from "../utils/dag";

/**
 * Detect a dependency cycle and return the offending path, if any.
 */
export const detectDependencyCycle = (orders: WorkOrder[]): string[] | null => {
  const graph: Record<string, string[]> = {};
  orders.forEach((o) => {
    graph[o.id] = o.dependsOnWorkOrderIds || [];
  });
  return findCycle(graph);
};

/**
 * Validate that scheduled work orders do not overlap per work center.
 */
export const validateNoOverlaps = (scheduled: ScheduledWorkOrder[]): string[] => {
  const errors: string[] = [];
  const byCenter: Record<string, ScheduledWorkOrder[]> = {};
  scheduled.forEach((o) => {
    const centerId = o.workOrder.workCenterId;
    byCenter[centerId] = byCenter[centerId] ?? [];
    byCenter[centerId].push(o);
  });

  Object.entries(byCenter).forEach(([centerId, orders]) => {
    const sorted = orders.sort(
      (a, b) => a.scheduledStart.toMillis() - b.scheduledStart.toMillis()
    );
    for (let i = 0; i < sorted.length - 1; i++) {
      const current = sorted[i]!;
      const next = sorted[i + 1]!;
      if (overlaps(current.scheduledStart, current.scheduledEnd, next.scheduledStart, next.scheduledEnd)) {
        errors.push(
          `Overlap on center ${centerId}: ${current.workOrder.workOrderNumber} overlaps ${next.workOrder.workOrderNumber}`
        );
      }
    }
  });
  return errors;
};

/**
 * Validate that dependency ordering is respected in the schedule.
 */
export const validateDependencies = (scheduled: ScheduledWorkOrder[], all: WorkOrder[]): string[] => {
  const errors: string[] = [];
  const byId = new Map(all.map((o) => [o.id, o]));
  const scheduleMap = new Map(scheduled.map((o) => [o.workOrder.id, o]));

  for (const order of all) {
    const scheduledOrder = scheduleMap.get(order.id);
    if (!scheduledOrder) continue;
    for (const depId of order.dependsOnWorkOrderIds) {
      const parent = scheduleMap.get(depId);
      if (!parent) continue;
      if (scheduledOrder.scheduledStart < parent.scheduledEnd) {
        const parentName = byId.get(depId)?.workOrderNumber ?? depId;
        errors.push(`${order.workOrderNumber} starts before dependency ${parentName} finishes`);
      }
    }
  }
  return errors;
};

/**
 * Attach original start/end timestamps to scheduled orders for diffing.
 */
export const toScheduled = (orders: WorkOrder[], updated: ScheduledWorkOrder[]) =>
  updated.map((o) => ({
    ...o,
    originalStart: toUtc(orders.find((wo) => wo.id === o.workOrder.id)?.startDate ?? "").toISO(),
    originalEnd: toUtc(orders.find((wo) => wo.id === o.workOrder.id)?.endDate ?? "").toISO(),
  }));
