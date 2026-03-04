import { DateTime } from "luxon";
import {
  findNextShiftWindow,
  iso,
  minutesBetween,
  overlaps,
  toUtc,
} from "../utils/date-utils";
import { detectDependencyCycle } from "./constraint-checker";
import {
  ChangeRecord,
  ReflowInput,
  ReflowResult,
  ScheduledWorkOrder,
  WorkCenter,
  WorkOrder,
} from "./types";

export class ReflowService {
  reflow(input: ReflowInput): ReflowResult {
    const cycle = detectDependencyCycle(input.workOrders);
    if (cycle) {
      throw new Error(`Dependency cycle detected: ${cycle.join(" -> ")}`);
    }

    const centerMap = new Map<string, WorkCenter>(
      input.workCenters.map((wc) => [wc.docId, wc])
    );

    const topoOrders = this.topologicalSort(input.workOrders);
    const scheduled: ScheduledWorkOrder[] = [];
    const centerAvailability = new Map<string, DateTime>();
    const globalExplanation: string[] = [];

    for (const order of topoOrders) {
      const center = centerMap.get(order.data.workCenterId);
      if (!center) {
        throw new Error(`Missing work center ${order.data.workCenterId} for order ${order.data.workOrderNumber}`);
      }

      const parentsDone = this.latestParentEnd(order, scheduled);
      const originalStart = toUtc(order.data.startDate);
      const initialCandidate = order.data.isMaintenance
        ? originalStart
        : DateTime.max(originalStart, parentsDone ?? originalStart);

      const centerReady = centerAvailability.get(order.data.workCenterId) ?? initialCandidate;
      let candidateStart = DateTime.max(initialCandidate, centerReady);

      if (!order.data.isMaintenance) {
        candidateStart = this.alignToNextWork(candidateStart, center);
      }

      const totalDuration = order.data.durationMinutes + (order.data.setupTimeMinutes ?? 0);
      const scheduledEnd = this.calculateEndDateWithConstraints(candidateStart, totalDuration, center);
      // @upgrade: replace greedy scheduling with heuristic to minimize total delay and center idle time.

      // Update center availability
      centerAvailability.set(order.data.workCenterId, scheduledEnd);

      const explanation = this.buildExplanation(order, {
        candidateStart,
        parentsDone,
        centerReady,
        center,
      });

      scheduled.push({
        ...order,
        scheduledStart: candidateStart,
        scheduledEnd,
        scheduleExplanation: explanation,
      });
    }

    const changes: ChangeRecord[] = scheduled.map((s) => {
      const originalStart = toUtc(s.data.startDate);
      const originalEnd = toUtc(s.data.endDate);
      const delta = minutesBetween(originalStart, s.scheduledStart);
      return {
        workOrderNumber: s.data.workOrderNumber,
        workCenterId: s.data.workCenterId,
        originalStart: iso(originalStart),
        originalEnd: iso(originalEnd),
        newStart: iso(s.scheduledStart),
        newEnd: iso(s.scheduledEnd),
        deltaMinutes: delta,
        explanation: s.scheduleExplanation,
      };
    });

    globalExplanation.push(
      "Orders processed in topological dependency order, respecting work-center sequential availability and shift/maintenance calendars."
    );

    return { updatedWorkOrders: scheduled, changes, explanation: globalExplanation };
  }

  private topologicalSort(orders: WorkOrder[]): WorkOrder[] {
    const inDegree = new Map<string, number>();
    const graph = new Map<string, string[]>();
    orders.forEach((o) => {
      inDegree.set(o.docId, 0);
      graph.set(o.docId, []);
    });
    orders.forEach((o) => {
      for (const dep of o.data.dependsOnWorkOrderIds) {
        inDegree.set(o.docId, (inDegree.get(o.docId) ?? 0) + 1);
        graph.get(dep)?.push(o.docId);
      }
    });

    const queue: string[] = [];
    inDegree.forEach((deg, node) => {
      if (deg === 0) queue.push(node);
    });

    const result: WorkOrder[] = [];
    while (queue.length) {
      const node = queue.shift()!;
      const order = orders.find((o) => o.docId === node);
      if (order) result.push(order);
      for (const neighbor of graph.get(node) ?? []) {
        const next = (inDegree.get(neighbor) ?? 1) - 1;
        inDegree.set(neighbor, next);
        if (next === 0) queue.push(neighbor);
      }
    }

    if (result.length !== orders.length) {
      throw new Error("Topological sort failed; possible cycle present.");
    }
    // stable sort by original start to keep deterministic behavior for same level nodes
    return result.sort(
      (a, b) =>
        toUtc(a.data.startDate).toMillis() - toUtc(b.data.startDate).toMillis()
    );
  }

  private latestParentEnd(order: WorkOrder, scheduled: ScheduledWorkOrder[]): DateTime | null {
    const parents = order.data.dependsOnWorkOrderIds;
    if (!parents || parents.length === 0) return null;
    const parentOrders = scheduled.filter((o) => parents.includes(o.docId));
    if (parentOrders.length === 0) return null;
    return parentOrders.reduce((max, o) =>
      o.scheduledEnd > max ? o.scheduledEnd : max
    , parentOrders[0].scheduledEnd);
  }

  private alignToNextWork(start: DateTime, center: WorkCenter): DateTime {
    let cursor = start.toUTC();
    for (let i = 0; i < 10; i++) {
      const maintenance = center.data.maintenanceWindows.find((w) => {
        const mStart = toUtc(w.startDate);
        const mEnd = toUtc(w.endDate);
        return cursor >= mStart && cursor < mEnd;
      });
      if (maintenance) {
        cursor = toUtc(maintenance.endDate);
        continue;
      }

      const window = findNextShiftWindow(cursor, center);
      if (!window) {
        throw new Error(`No available shift found after ${cursor.toISO()} for center ${center.data.name}`);
      }

      if (cursor < window.start) {
        cursor = window.start;
      } else if (cursor >= window.end) {
        cursor = window.end.plus({ minutes: 1 });
        continue;
      }
      return cursor;
    }
    throw new Error(`Failed to align start time after checking multiple windows.`);
  }

  private calculateEndDateWithConstraints(
    start: DateTime,
    durationMinutes: number,
    center: WorkCenter
  ): DateTime {
    let remaining = durationMinutes;
    let cursor = start.toUTC();

    while (remaining > 0) {
      const window = findNextShiftWindow(cursor, center);
      if (!window) throw new Error(`No shift available after ${cursor.toISO()} for center ${center.data.name}`);

      if (cursor < window.start) cursor = window.start;
      if (cursor >= window.end) {
        cursor = window.end.plus({ minutes: 1 });
        continue;
      }

      // Maintenance inside this shift window
      const nextMaintenance = center.data.maintenanceWindows
        .map((mw) => ({
          start: toUtc(mw.startDate),
          end: toUtc(mw.endDate),
        }))
        .filter((mw) => mw.start < window.end && mw.end > cursor)
        .sort((a, b) => a.start.toMillis() - b.start.toMillis())[0];

      const workingEnd = nextMaintenance ? DateTime.min(window.end, nextMaintenance.start) : window.end;
      const availableMinutes = minutesBetween(cursor, workingEnd);

      if (availableMinutes > 0) {
        const chunk = Math.min(availableMinutes, remaining);
        remaining -= chunk;
        cursor = cursor.plus({ minutes: chunk });
      }

      if (remaining <= 0) break;

      if (nextMaintenance && cursor >= nextMaintenance.start && cursor < nextMaintenance.end) {
        cursor = nextMaintenance.end;
      } else {
        cursor = window.end.plus({ minutes: 1 });
      }
    }

    return cursor;
  }

  private buildExplanation(
    order: WorkOrder,
    ctx: {
      candidateStart: DateTime;
      parentsDone: DateTime | null;
      centerReady: DateTime;
      center: WorkCenter;
    }
  ): string[] {
    const notes: string[] = [];
    const originalStart = toUtc(order.data.startDate);
    if (order.data.isMaintenance) notes.push("Maintenance order kept at original start.");
    if (ctx.parentsDone && ctx.parentsDone > originalStart) {
      notes.push(`Delayed until dependencies finished at ${ctx.parentsDone.toISO()}.`);
    }
    if (ctx.centerReady > originalStart) {
      notes.push(`Queued behind earlier work on center ${ctx.center.data.name}.`);
    }
    if (ctx.candidateStart > originalStart && !order.data.isMaintenance) {
      notes.push(`Shifted to ${ctx.candidateStart.toISO()} respecting shifts/maintenance.`);
    }
    return notes.length ? notes : ["No change needed from original schedule."];
  }
}
