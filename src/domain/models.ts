import { DateTime } from "luxon";

/** Unique identifier type used for domain entities. */
export type Identifier = string;

/** Represents a recurring shift window for a work center. */
export interface ShiftWindow {
  /** Day of week where 0 = Sunday, 6 = Saturday. */
  dayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** Hour of day (0-23) when the shift starts, in the work center's time zone. */
  startHour: number;
  /** Hour of day (0-23) when the shift ends; may be <= startHour for cross‑midnight shifts. */
  endHour: number;
}

/** Period during which the work center cannot process orders. */
export interface MaintenanceWindow {
  startDate: string;
  endDate: string;
  reason?: string | undefined;
}

/** A production or maintenance work order to be scheduled. */
export interface WorkOrder {
  id: Identifier;
  workOrderNumber: string;
  manufacturingOrderId: string;
  workCenterId: Identifier;
  startDate: string;
  endDate: string;
  durationMinutes: number;
  isMaintenance: boolean;
  dependsOnWorkOrderIds: Identifier[];
  setupTimeMinutes?: number | undefined;
}

/** A resource (machine/line) capable of running work orders. */
export interface WorkCenter {
  id: Identifier;
  name: string;
  shifts: ShiftWindow[];
  maintenanceWindows: MaintenanceWindow[];
  /** Optional IANA time zone; defaults to UTC when omitted. */
  timeZone?: string | undefined;
}

/** Optional supporting manufacturing order metadata. */
export interface ManufacturingOrder {
  id: Identifier;
  manufacturingOrderNumber: string;
  itemId: string;
  quantity: number;
  dueDate: string;
}

/** Result of constraint validation on a schedule. */
export interface ConstraintResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

/** A contiguous piece of time allocated to a work order. */
export interface ScheduledSegment {
  start: DateTime;
  end: DateTime;
  type: "setup" | "work" | "pause";
  reason?: string;
}

/** Scheduling outcome for a single work order. */
export interface ScheduledWorkOrder {
  workOrder: WorkOrder;
  scheduledStart: DateTime;
  scheduledEnd: DateTime;
  segments: ScheduledSegment[];
  explanation: string[];
}

/** Delta between the original plan and the computed schedule. */
export interface ChangeRecord {
  workOrderNumber: string;
  workCenterId: string;
  originalStart: string;
  originalEnd: string;
  newStart: string;
  newEnd: string;
  deltaMinutes: number;
  explanation: string[];
}

/** Full scheduling run output. */
export interface ScheduleResult {
  scheduledOrders: ScheduledWorkOrder[];
  changes: ChangeRecord[];
  constraintResult: ConstraintResult;
  metrics: OptimizationMetrics;
}

/** Input to the scheduler for a single scenario. */
export interface ScenarioInput {
  name?: string | undefined;
  description?: string | undefined;
  workOrders: WorkOrder[];
  workCenters: WorkCenter[];
  manufacturingOrders?: ManufacturingOrder[] | undefined;
}

/** Output for a scenario including the schedule result. */
export interface ScenarioOutput {
  scenario: ScenarioInput;
  schedule: ScheduleResult;
}

/** High-level optimization metrics for a schedule. */
export interface OptimizationMetrics {
  totalDelayMinutes: number;
  makespanMinutes: number;
  avgCenterUtilization: number;
}
