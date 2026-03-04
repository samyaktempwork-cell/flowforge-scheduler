import { z } from "zod";
import { ConstraintResult, ScenarioInput, ShiftWindow } from "../domain/models";

/** Error thrown when scenario validation fails. */
export class ValidationError extends Error {
  public readonly details: string[];

  constructor(message: string, details: string[]) {
    super(message);
    this.name = "ValidationError";
    this.details = details;
  }
}

const shiftWindowSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6) as unknown as z.ZodType<ShiftWindow["dayOfWeek"]>,
  startHour: z.number().int().min(0).max(23),
  endHour: z.number().int().min(0).max(23),
});

const maintenanceWindowSchema = z.object({
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  reason: z.string().optional(),
});

const workOrderSchema = z.object({
  id: z.string().min(1),
  workOrderNumber: z.string().min(1),
  manufacturingOrderId: z.string().min(1),
  workCenterId: z.string().min(1),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  durationMinutes: z.number().positive(),
  isMaintenance: z.boolean(),
  dependsOnWorkOrderIds: z.array(z.string()),
  setupTimeMinutes: z.number().nonnegative().optional(),
});

const workCenterSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  shifts: z.array(shiftWindowSchema).nonempty(),
  maintenanceWindows: z.array(maintenanceWindowSchema),
  timeZone: z.string().optional(),
});

const manufacturingOrderSchema = z.object({
  id: z.string().min(1),
  manufacturingOrderNumber: z.string().min(1),
  itemId: z.string().min(1),
  quantity: z.number().positive(),
  dueDate: z.string().datetime(),
});

const scenarioSchema = z.object({
  name: z.string().optional(),
  description: z.string().optional(),
  workOrders: z.array(workOrderSchema).nonempty(),
  workCenters: z.array(workCenterSchema).nonempty(),
  manufacturingOrders: z.array(manufacturingOrderSchema).optional(),
});

/**
 * Validate and coerce an unknown object into a strongly typed ScenarioInput.
 * @throws {ValidationError} when validation fails.
 */
export const parseScenarioInput = (input: unknown): ScenarioInput => {
  const parsed = scenarioSchema.safeParse(input);
  if (!parsed.success) {
    const details = parsed.error.issues.map(
      (issue) => `${issue.path.join(".") || "root"}: ${issue.message}`
    );
    throw new ValidationError("Scenario validation failed", details);
  }
  return parsed.data;
};

/**
 * Produce a constraint result without throwing, useful for CLI validation.
 */
export const validateScenarioInput = (input: unknown): ConstraintResult => {
  try {
    parseScenarioInput(input);
    return { valid: true, errors: [], warnings: [] };
  } catch (err) {
    if (err instanceof ValidationError) {
      return { valid: false, errors: err.details, warnings: [] };
    }
    return { valid: false, errors: [(err as Error).message], warnings: [] };
  }
};
