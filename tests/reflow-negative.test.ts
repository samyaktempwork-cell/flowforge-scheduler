import { describe, expect, it } from "vitest";
import { DateTime } from "luxon";
import { ReflowService } from "../src/reflow/reflow.service";
import { CycleError } from "../src/errors/cycle-error";
import { ValidationError } from "../src/utils/validation";
import type { ScenarioInput } from "../src/domain/models";

const service = new ReflowService();

describe("ReflowService negative and edge cases", () => {
  it("throws CycleError for cyclic dependencies", () => {
    const scenario: ScenarioInput = {
      workCenters: [
        {
          id: "c1",
          name: "Line 1",
          shifts: [{ dayOfWeek: 1, startHour: 8, endHour: 16 }],
          maintenanceWindows: [],
        },
      ],
      workOrders: [
        {
          id: "a",
          workOrderNumber: "A",
          manufacturingOrderId: "m1",
          workCenterId: "c1",
          startDate: "2026-03-02T08:00:00Z",
          endDate: "2026-03-02T10:00:00Z",
          durationMinutes: 120,
          isMaintenance: false,
          dependsOnWorkOrderIds: ["b"],
        },
        {
          id: "b",
          workOrderNumber: "B",
          manufacturingOrderId: "m1",
          workCenterId: "c1",
          startDate: "2026-03-02T10:00:00Z",
          endDate: "2026-03-02T12:00:00Z",
          durationMinutes: 120,
          isMaintenance: false,
          dependsOnWorkOrderIds: ["a"],
        },
      ],
    } as const;

    expect(() => service.reflow(scenario)).toThrow(CycleError);
  });

  it("rejects scenarios with no shift windows", () => {
    const scenario: ScenarioInput = {
      workCenters: [
        {
          id: "c1",
          name: "Empty",
          shifts: [] as any[],
          maintenanceWindows: [],
        },
      ],
      workOrders: [
        {
          id: "a",
          workOrderNumber: "A",
          manufacturingOrderId: "m1",
          workCenterId: "c1",
          startDate: "2026-03-02T08:00:00Z",
          endDate: "2026-03-02T10:00:00Z",
          durationMinutes: 120,
          isMaintenance: false,
          dependsOnWorkOrderIds: [],
        },
      ],
    } as const;

    expect(() => service.reflow(scenario as any)).toThrow(ValidationError);
  });

  it("handles cross-midnight shifts without overlaps", () => {
    const scenario: ScenarioInput = {
      workCenters: [
        {
          id: "night",
          name: "Night Shift Line",
          shifts: [{ dayOfWeek: 1, startHour: 22, endHour: 6 }],
          maintenanceWindows: [],
        },
      ],
      workOrders: [
        {
          id: "n1",
          workOrderNumber: "N1",
          manufacturingOrderId: "m2",
          workCenterId: "night",
          startDate: "2026-03-02T20:00:00Z",
          endDate: "2026-03-03T04:00:00Z",
          durationMinutes: 360,
          isMaintenance: false,
          dependsOnWorkOrderIds: [],
        },
      ],
    } as const;

    const result = service.reflow(scenario);
    const scheduled = result.scheduledOrders[0]!;
    expect(scheduled.scheduledStart.toISO()).toBe("2026-03-02T22:00:00.000Z");
    expect(scheduled.scheduledEnd.toISO()).toBe("2026-03-03T04:00:00.000Z");
    expect(scheduled.segments.some((s) => s.start.day !== s.end.day)).toBe(true);
  });

  it("schedules long dependency chains honoring earliest-finish priority", () => {
    const scenario: ScenarioInput = {
      workCenters: [
        {
          id: "c1",
          name: "Center 1",
          shifts: [{ dayOfWeek: 1, startHour: 8, endHour: 18 }],
          maintenanceWindows: [],
        },
        {
          id: "c2",
          name: "Center 2",
          shifts: [{ dayOfWeek: 1, startHour: 8, endHour: 18 }],
          maintenanceWindows: [],
        },
      ],
      workOrders: [
        {
          id: "root",
          workOrderNumber: "ROOT",
          manufacturingOrderId: "m3",
          workCenterId: "c1",
          startDate: "2026-03-02T08:00:00Z",
          endDate: "2026-03-02T09:00:00Z",
          durationMinutes: 60,
          isMaintenance: false,
          dependsOnWorkOrderIds: [],
        },
        {
          id: "fast",
          workOrderNumber: "FAST",
          manufacturingOrderId: "m3",
          workCenterId: "c2",
          startDate: "2026-03-02T08:00:00Z",
          endDate: "2026-03-02T09:30:00Z",
          durationMinutes: 30,
          isMaintenance: false,
          dependsOnWorkOrderIds: ["root"],
        },
        {
          id: "slow",
          workOrderNumber: "SLOW",
          manufacturingOrderId: "m3",
          workCenterId: "c1",
          startDate: "2026-03-02T09:00:00Z",
          endDate: "2026-03-02T12:00:00Z",
          durationMinutes: 180,
          isMaintenance: false,
          dependsOnWorkOrderIds: ["root"],
        },
        {
          id: "finish",
          workOrderNumber: "FINISH",
          manufacturingOrderId: "m3",
          workCenterId: "c1",
          startDate: "2026-03-02T12:00:00Z",
          endDate: "2026-03-02T13:00:00Z",
          durationMinutes: 60,
          isMaintenance: false,
          dependsOnWorkOrderIds: ["fast", "slow"],
        },
      ],
    } as const;

    const result = service.reflow(scenario);
    const slow = result.scheduledOrders.find((o) => o.workOrder.id === "slow")!;
    const fast = result.scheduledOrders.find((o) => o.workOrder.id === "fast")!;
    const finish = result.scheduledOrders.find((o) => o.workOrder.id === "finish")!;

    expect(fast.scheduledStart >= DateTime.fromISO("2026-03-02T09:00:00Z")).toBe(true);
    expect(slow.scheduledStart >= DateTime.fromISO("2026-03-02T09:00:00Z")).toBe(true);
    expect(finish.scheduledStart >= slow.scheduledEnd).toBe(true);
    expect(finish.scheduledStart >= fast.scheduledEnd).toBe(true);
    // Priority queue should allow FAST to finish first even though SLOW shares center with ROOT.
    expect(fast.scheduledEnd < slow.scheduledEnd).toBe(true);
  });
});
