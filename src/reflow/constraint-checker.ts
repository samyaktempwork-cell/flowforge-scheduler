import { DateTime } from "luxon";
import { overlaps, toUtc } from "../utils/date-utils";
import { ScheduledWorkOrder, WorkOrder } from "./types";

export const detectDependencyCycle = (orders: WorkOrder[]): string[] | null => {
  const graph = new Map<string, string[]>();
  orders.forEach((o) => graph.set(o.docId, o.data.dependsOnWorkOrderIds || []));

  const visited = new Set<string>();
  const stack = new Set<string>();
  const path: string[] = [];

  const dfs = (node: string): boolean => {
    if (stack.has(node)) {
      path.push(node);
      return true;
    }
    if (visited.has(node)) return false;
    visited.add(node);
    stack.add(node);
    for (const neighbor of graph.get(node) ?? []) {
      if (dfs(neighbor)) {
        path.push(node);
        return true;
      }
    }
    stack.delete(node);
    return false;
  };

  for (const node of graph.keys()) {
    if (dfs(node)) {
      return path.reverse();
    }
  }
  return null;
};

export const validateNoOverlaps = (scheduled: ScheduledWorkOrder[]): string[] => {
  const errors: string[] = [];
  const byCenter: Record<string, ScheduledWorkOrder[]> = {};
  scheduled.forEach((o) => {
    const centerId = o.data.workCenterId;
    byCenter[centerId] = byCenter[centerId] ?? [];
    byCenter[centerId].push(o);
  });

  Object.entries(byCenter).forEach(([centerId, orders]) => {
    const sorted = orders.sort(
      (a, b) => a.scheduledStart.toMillis() - b.scheduledStart.toMillis()
    );
    for (let i = 0; i < sorted.length - 1; i++) {
      const current = sorted[i];
      const next = sorted[i + 1];
      if (overlaps(current.scheduledStart, current.scheduledEnd, next.scheduledStart, next.scheduledEnd)) {
        errors.push(
          `Overlap on center ${centerId}: ${current.data.workOrderNumber} overlaps ${next.data.workOrderNumber}`
        );
      }
    }
  });
  return errors;
};

export const validateDependencies = (scheduled: ScheduledWorkOrder[], all: WorkOrder[]): string[] => {
  const errors: string[] = [];
  const byId = new Map(all.map((o) => [o.docId, o]));
  const scheduleMap = new Map(scheduled.map((o) => [o.docId, o]));

  for (const order of all) {
    const scheduledOrder = scheduleMap.get(order.docId);
    if (!scheduledOrder) continue;
    for (const depId of order.data.dependsOnWorkOrderIds) {
      const parent = scheduleMap.get(depId);
      if (!parent) continue;
      if (scheduledOrder.scheduledStart < parent.scheduledEnd) {
        const parentName = byId.get(depId)?.data.workOrderNumber ?? depId;
        errors.push(
          `${order.data.workOrderNumber} starts before dependency ${parentName} finishes`
        );
      }
    }
  }
  return errors;
};

export const toScheduled = (orders: WorkOrder[], updated: ScheduledWorkOrder[]) =>
  updated.map((o) => ({
    ...o,
    originalStart: toUtc(orders.find((wo) => wo.docId === o.docId)?.data.startDate ?? "").toISO(),
    originalEnd: toUtc(orders.find((wo) => wo.docId === o.docId)?.data.endDate ?? "").toISO(),
  }));
