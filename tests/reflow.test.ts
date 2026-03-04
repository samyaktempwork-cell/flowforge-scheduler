import { describe, expect, it } from "vitest";
import { ReflowService } from "../src/reflow/reflow.service";
import { scenarios } from "../data/scenarios";
import { validateDependencies, validateNoOverlaps } from "../src/reflow/constraint-checker";

const service = new ReflowService();

describe("ReflowService", () => {
  it("resolves dependency delays without overlaps (Delay Cascade)", () => {
    const scenario = scenarios.find((s) => s.name === "Delay Cascade")!;
    const result = service.reflow(scenario.input);
    expect(validateDependencies(result.scheduledOrders, scenario.input.workOrders)).toHaveLength(0);
    expect(validateNoOverlaps(result.scheduledOrders)).toHaveLength(0);
    const wo101 = result.scheduledOrders.find((o) => o.workOrder.workOrderNumber === "WO-101")!;
    expect(wo101.scheduledStart.toISO()).toBe("2026-03-09T11:00:00.000Z");
  });

  it("pauses during maintenance and resumes next shift (Maintenance Interruption)", () => {
    const scenario = scenarios.find((s) => s.name === "Maintenance Interruption")!;
    const result = service.reflow(scenario.input);
    const wo200 = result.scheduledOrders.find((o) => o.workOrder.workOrderNumber === "WO-200")!;
    const wo201 = result.scheduledOrders.find((o) => o.workOrder.workOrderNumber === "WO-201")!;

    expect(validateNoOverlaps(result.scheduledOrders)).toHaveLength(0);
    expect(validateDependencies(result.scheduledOrders, scenario.input.workOrders)).toHaveLength(0);
    expect(wo200.scheduledEnd.toISO()).toBe("2026-03-11T07:00:00.000Z");
    expect(wo201.scheduledStart >= wo200.scheduledEnd).toBe(true);
  });

  it("queues overlapping work orders on same center (Center Conflict)", () => {
    const scenario = scenarios.find((s) => s.name === "Center Conflict")!;
    const result = service.reflow(scenario.input);
    expect(validateNoOverlaps(result.scheduledOrders)).toHaveLength(0);
    const wo300 = result.scheduledOrders.find((o) => o.workOrder.workOrderNumber === "WO-300")!;
    const wo301 = result.scheduledOrders.find((o) => o.workOrder.workOrderNumber === "WO-301")!;
    expect(wo301.scheduledStart.toISO()).toBe(wo300.scheduledEnd.toISO());
  });

  it("handles cross-midnight night shift (Night Shift Crossover)", () => {
    const scenario = scenarios.find((s) => s.name === "Night Shift Crossover")!;
    const result = service.reflow(scenario.input);
    expect(validateNoOverlaps(result.scheduledOrders)).toHaveLength(0);
    const wo401 = result.scheduledOrders.find((o) => o.workOrder.workOrderNumber === "WO-401")!;
    expect(wo401.scheduledStart.toISO()).toBe("2026-03-17T03:00:00.000Z");
  });

  it("skips dark days and maintenance on weekend line (Weekend Skip)", () => {
    const scenario = scenarios.find((s) => s.name === "Weekend Skip")!;
    const result = service.reflow(scenario.input);
    expect(validateDependencies(result.scheduledOrders, scenario.input.workOrders)).toHaveLength(0);
    expect(validateNoOverlaps(result.scheduledOrders)).toHaveLength(0);
    const last = result.scheduledOrders.find((o) => o.workOrder.workOrderNumber === "WO-502")!;
    expect(last.scheduledStart.weekday).toBe(2); // Tuesday restart after Sunday dark day
  });
});
