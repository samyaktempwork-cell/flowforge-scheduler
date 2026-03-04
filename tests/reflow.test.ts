import { describe, expect, it } from "vitest";
import { ReflowService } from "../src/reflow/reflow.service";
import { scenarios } from "../data/scenarios";
import { validateDependencies, validateNoOverlaps } from "../src/reflow/constraint-checker";

const service = new ReflowService();

describe("ReflowService", () => {
  it("resolves dependency delays without overlaps (Delay Cascade)", () => {
    const scenario = scenarios.find((s) => s.name === "Delay Cascade")!;
    const result = service.reflow(scenario.input);
    expect(validateDependencies(result.updatedWorkOrders, scenario.input.workOrders)).toHaveLength(0);
    expect(validateNoOverlaps(result.updatedWorkOrders)).toHaveLength(0);
    const wo101 = result.updatedWorkOrders.find((o) => o.data.workOrderNumber === "WO-101")!;
    expect(wo101.scheduledStart.toISO()).toBe("2026-03-09T11:00:00.000Z");
  });

  it("pauses during maintenance and resumes next shift (Maintenance Interruption)", () => {
    const scenario = scenarios.find((s) => s.name === "Maintenance Interruption")!;
    const result = service.reflow(scenario.input);
    const wo200 = result.updatedWorkOrders.find((o) => o.data.workOrderNumber === "WO-200")!;
    const wo201 = result.updatedWorkOrders.find((o) => o.data.workOrderNumber === "WO-201")!;

    expect(validateNoOverlaps(result.updatedWorkOrders)).toHaveLength(0);
    expect(validateDependencies(result.updatedWorkOrders, scenario.input.workOrders)).toHaveLength(0);
    expect(wo200.scheduledEnd.toISO()).toBe("2026-03-11T07:00:00.000Z");
    expect(wo201.scheduledStart >= wo200.scheduledEnd).toBe(true);
  });

  it("queues overlapping work orders on same center (Center Conflict)", () => {
    const scenario = scenarios.find((s) => s.name === "Center Conflict")!;
    const result = service.reflow(scenario.input);
    expect(validateNoOverlaps(result.updatedWorkOrders)).toHaveLength(0);
    const wo300 = result.updatedWorkOrders.find((o) => o.data.workOrderNumber === "WO-300")!;
    const wo301 = result.updatedWorkOrders.find((o) => o.data.workOrderNumber === "WO-301")!;
    expect(wo301.scheduledStart.toISO()).toBe(wo300.scheduledEnd.toISO());
  });
});
