import { ScheduleResult, ScheduledWorkOrder } from "../domain/models";
import { iso } from "./date-utils";

type GanttBar = {
  id: string;
  label: string;
  workCenterId: string;
  start: string;
  end: string;
  segments: Array<{ start: string; end: string; type: string; reason?: string | undefined }>;
};

/** Convert a schedule result into a Gantt-friendly JSON structure. */
export const toGanttJson = (result: ScheduleResult): { tasks: GanttBar[] } => ({
  tasks: result.scheduledOrders.map(toGanttBar),
});

/** Convert a schedule result to CSV rows. */
export const toCsv = (result: ScheduleResult): string => {
  const header = "workOrderNumber,workCenterId,start,end,type,reason";
  const rows = result.scheduledOrders.flatMap((order) =>
    order.segments
      .filter((s) => s.type !== "pause")
      .map(
        (segment) =>
          [
            order.workOrder.workOrderNumber,
            order.workOrder.workCenterId,
            iso(segment.start),
            iso(segment.end),
            segment.type,
            segment.reason ?? "",
          ].join(",")
      )
  );
  return [header, ...rows].join("\n");
};

const toGanttBar = (order: ScheduledWorkOrder): GanttBar => ({
  id: order.workOrder.id,
  label: order.workOrder.workOrderNumber,
  workCenterId: order.workOrder.workCenterId,
  start: iso(order.scheduledStart),
  end: iso(order.scheduledEnd),
  segments: order.segments.map((s) => ({
    start: iso(s.start),
    end: iso(s.end),
    type: s.type,
    reason: s.reason,
  })),
});
