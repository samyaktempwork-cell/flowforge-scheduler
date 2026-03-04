import { DateTime } from "luxon";
import { iso, minutesBetween, toUtc, findNextShiftWindow } from "../utils/date-utils";
import { detectDependencyCycle, validateDependencies, validateNoOverlaps } from "./constraint-checker";
import {
  ChangeRecord,
  ConstraintResult,
  OptimizationMetrics,
  ScenarioInput,
  ScheduleResult,
  ScheduledSegment,
  ScheduledWorkOrder,
  WorkCenter,
  WorkOrder,
} from "../domain/models";
import { CycleError } from "../errors/cycle-error";
import { PriorityQueue } from "../utils/priority-queue";
import { parseScenarioInput } from "../utils/validation";
import { calculateMetrics } from "../utils/metrics";

export class SchedulingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SchedulingError";
  }
}

/**
 * Schedules work orders while respecting dependency, shift, and maintenance constraints.
 */
export class ReflowService {
  /**
   * Compute a new schedule for the provided scenario input.
   */
  reflow(rawInput: ScenarioInput): ScheduleResult {
    const input = parseScenarioInput(rawInput);
    const cycle = detectDependencyCycle(input.workOrders);
    if (cycle) {
      throw new CycleError(cycle);
    }

    const centerMap = new Map<string, WorkCenter>(
      input.workCenters.map((wc) => [wc.id, wc])
    );

    const scheduledOrders: ScheduledWorkOrder[] = [];
    const centerAvailability = new Map<string, DateTime>();
    const finishedAt = new Map<string, DateTime>();

    const indegree = new Map<string, number>();
    const dependents = new Map<string, string[]>();
    input.workOrders.forEach((o) => {
      indegree.set(o.id, o.dependsOnWorkOrderIds.length);
      o.dependsOnWorkOrderIds.forEach((dep) => {
        const list = dependents.get(dep) ?? [];
        list.push(o.id);
        dependents.set(dep, list);
      });
    });

    const ready = new Set<string>(
      input.workOrders.filter((o) => (indegree.get(o.id) ?? 0) === 0).map((o) => o.id)
    );

    while (ready.size > 0) {
      const pq = new PriorityQueue<string>();
      const planCache = new Map<string, ScheduledWorkOrder>();

      ready.forEach((orderId) => {
        const order = input.workOrders.find((o) => o.id === orderId)!;
        const plan = this.planOrder(order, centerMap, centerAvailability, finishedAt);
        planCache.set(orderId, plan);
        pq.enqueue(orderId, plan.scheduledEnd.toMillis());
      });

      const nextId = pq.dequeue()!;
      ready.delete(nextId);

      const plan = planCache.get(nextId)!;
      scheduledOrders.push(plan);
      centerAvailability.set(plan.workOrder.workCenterId, plan.scheduledEnd);
      finishedAt.set(plan.workOrder.id, plan.scheduledEnd);

      (dependents.get(nextId) ?? []).forEach((childId) => {
        const next = (indegree.get(childId) ?? 0) - 1;
        indegree.set(childId, next);
        if (next === 0) ready.add(childId);
      });
    }

    if (scheduledOrders.length !== input.workOrders.length) {
      throw new SchedulingError("Scheduling failed; unresolved dependencies remain.");
    }

    const changes: ChangeRecord[] = scheduledOrders.map((s) => {
      const originalStart = toUtc(s.workOrder.startDate);
      const originalEnd = toUtc(s.workOrder.endDate);
      return {
        workOrderNumber: s.workOrder.workOrderNumber,
        workCenterId: s.workOrder.workCenterId,
        originalStart: iso(originalStart),
        originalEnd: iso(originalEnd),
        newStart: iso(s.scheduledStart),
        newEnd: iso(s.scheduledEnd),
        deltaMinutes: minutesBetween(originalStart, s.scheduledStart),
        explanation: s.explanation,
      };
    });

    const constraintResult: ConstraintResult = {
      valid: true,
      errors: [],
      warnings: [],
    };
    constraintResult.errors.push(...validateDependencies(scheduledOrders, input.workOrders));
    constraintResult.errors.push(...validateNoOverlaps(scheduledOrders));
    constraintResult.valid = constraintResult.errors.length === 0;

    const metrics = calculateMetrics(scheduledOrders, changes);

    return { scheduledOrders, changes, constraintResult, metrics };
  }

  private planOrder(
    order: WorkOrder,
    centers: Map<string, WorkCenter>,
    centerAvailability: Map<string, DateTime>,
    finishedAt: Map<string, DateTime>
  ): ScheduledWorkOrder {
    const center = centers.get(order.workCenterId);
    if (!center) {
      throw new SchedulingError(`Missing work center ${order.workCenterId} for order ${order.workOrderNumber}`);
    }

    const parentsDone = this.latestParentEnd(order, finishedAt);
    const originalStart = toUtc(order.startDate);
    const centerReady = centerAvailability.get(order.workCenterId) ?? originalStart;
    const initialCandidate = order.isMaintenance
      ? originalStart
      : DateTime.max(originalStart, parentsDone ?? originalStart, centerReady);

    const candidateStart = this.alignToNextWork(initialCandidate, center);
    const totalDuration = order.durationMinutes + (order.setupTimeMinutes ?? 0);
    const segments = this.buildSegments(candidateStart, totalDuration, center, order);

    const scheduledStart = segments.find((s) => s.type !== "pause")?.start ?? candidateStart;
    const scheduledEnd = segments[segments.length - 1]?.end ?? candidateStart;
    const explanation = this.buildExplanation(order, {
      candidateStart,
      parentsDone,
      centerReady,
      center,
    });

    return {
      workOrder: order,
      scheduledStart,
      scheduledEnd,
      segments,
      explanation,
    };
  }

  private latestParentEnd(order: WorkOrder, finishedAt: Map<string, DateTime>): DateTime | null {
    const parents = order.dependsOnWorkOrderIds;
    if (!parents || parents.length === 0) return null;
    const endTimes = parents.map((id) => finishedAt.get(id)).filter((v): v is DateTime => !!v);
    if (endTimes.length === 0) return null;
    return endTimes.reduce((max, dt) => (dt > max ? dt : max), endTimes[0]!);
  }

  private alignToNextWork(start: DateTime, center: WorkCenter): DateTime {
    let cursor = start.toUTC().startOf("minute");
    for (let i = 0; i < 14; i++) {
      const window = findNextShiftWindow(cursor, center);
      if (!window) {
        throw new SchedulingError(`No available shift found after ${cursor.toISO()} for center ${center.name}`);
      }

      if (cursor < window.start) {
        cursor = window.start;
      } else if (cursor >= window.end) {
        cursor = window.end.plus({ minutes: 1 });
        continue;
      }
      return cursor;
    }
    throw new SchedulingError(`Failed to align start time for center ${center.name}.`);
  }

  private buildSegments(
    start: DateTime,
    totalMinutes: number,
    center: WorkCenter,
    order: WorkOrder
  ): ScheduledSegment[] {
    let remainingSetup = order.setupTimeMinutes ?? 0;
    let remainingWork = totalMinutes - remainingSetup;
    let cursor = start.toUTC();
    const segments: ScheduledSegment[] = [];

    while (remainingSetup + remainingWork > 0) {
      const window = findNextShiftWindow(cursor, center);
      if (!window) {
        throw new SchedulingError(`No shift available after ${cursor.toISO()} for center ${center.name}`);
      }

      if (cursor < window.start) {
        segments.push({ type: "pause", start: cursor, end: window.start, reason: "Awaiting shift" });
        cursor = window.start;
      }

      const maint = center.maintenanceWindows
        .map((mw) => ({
          start: toUtc(mw.startDate),
          end: toUtc(mw.endDate),
          reason: mw.reason,
        }))
        .filter((mw) => mw.start < window.end && mw.end > cursor)
        .sort((a, b) => a.start.toMillis() - b.start.toMillis())[0];

      const windowEnd = maint ? DateTime.min(window.end, maint.start) : window.end;
      const availableMinutes = minutesBetween(cursor, windowEnd);

      if (availableMinutes > 0 && remainingSetup > 0) {
        const chunk = Math.min(availableMinutes, remainingSetup);
        const end = cursor.plus({ minutes: chunk });
        segments.push({ type: "setup", start: cursor, end });
        cursor = end;
        remainingSetup -= chunk;
        continue;
      }

      if (availableMinutes > 0 && remainingWork > 0) {
        const chunk = Math.min(availableMinutes, remainingWork);
        const end = cursor.plus({ minutes: chunk });
        segments.push({ type: "work", start: cursor, end });
        cursor = end;
        remainingWork -= chunk;
      }

      if (remainingSetup + remainingWork <= 0) break;

      if (maint && cursor >= maint.start && cursor < maint.end) {
        segments.push({
          type: "pause",
          start: cursor,
          end: maint.end,
          reason: maint.reason ? `Maintenance: ${maint.reason}` : "Maintenance",
        });
        cursor = maint.end;
      } else {
        cursor = window.end.plus({ minutes: 1 });
      }
    }

    return segments;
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
    const originalStart = toUtc(order.startDate);
    if (order.isMaintenance) notes.push("Maintenance order honored within shift calendar.");
    if (ctx.parentsDone && ctx.parentsDone > originalStart) {
      notes.push(`Delayed until dependencies finished at ${ctx.parentsDone.toISO()}.`);
    }
    if (ctx.centerReady > originalStart) {
      notes.push(`Queued behind earlier work on center ${ctx.center.name}.`);
    }
    if (ctx.candidateStart > originalStart && !order.isMaintenance) {
      notes.push(`Aligned to shift and maintenance windows at ${ctx.candidateStart.toISO()}.`);
    }
    return notes.length ? notes : ["No change needed from original schedule."];
  }
}
