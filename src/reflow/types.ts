import { DateTime } from "luxon";

export type DocBase<T extends string, D> = {
  docId: string;
  docType: T;
  data: D;
};

export type WorkOrder = DocBase<
  "workOrder",
  {
    workOrderNumber: string;
    manufacturingOrderId: string;
    workCenterId: string;
    startDate: string;
    endDate: string;
    durationMinutes: number;
    isMaintenance: boolean;
    dependsOnWorkOrderIds: string[];
    setupTimeMinutes?: number;
  }
>;

export type WorkCenter = DocBase<
  "workCenter",
  {
    name: string;
    shifts: Array<{
      dayOfWeek: number; // 0-6, Sunday = 0
      startHour: number; // 0-23
      endHour: number; // 0-23
    }>;
    maintenanceWindows: Array<{
      startDate: string;
      endDate: string;
      reason?: string;
    }>;
  }
>;

export type ManufacturingOrder = DocBase<
  "manufacturingOrder",
  {
    manufacturingOrderNumber: string;
    itemId: string;
    quantity: number;
    dueDate: string;
  }
>;

export type ReflowInput = {
  workOrders: WorkOrder[];
  workCenters: WorkCenter[];
  manufacturingOrders?: ManufacturingOrder[];
};

export type ScheduledWorkOrder = WorkOrder & {
  scheduledStart: DateTime;
  scheduledEnd: DateTime;
  scheduleExplanation: string[];
};

export type ChangeRecord = {
  workOrderNumber: string;
  workCenterId: string;
  originalStart: string;
  originalEnd: string;
  newStart: string;
  newEnd: string;
  deltaMinutes: number;
  explanation: string[];
};

export type ReflowResult = {
  updatedWorkOrders: ScheduledWorkOrder[];
  changes: ChangeRecord[];
  explanation: string[];
};
