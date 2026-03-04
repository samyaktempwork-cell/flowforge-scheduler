import { ReflowService } from "./reflow/reflow.service";
import { scenarios } from "../data/scenarios";
import { iso } from "./utils/date-utils";

const service = new ReflowService();

for (const scenario of scenarios) {
  console.log("\n==============================");
  console.log(`Scenario: ${scenario.name}`);
  console.log(scenario.description);
  console.log("==============================");

  const result = service.reflow(scenario.input);

  const totalDelay = result.changes
    .map((c) => Math.max(0, c.deltaMinutes))
    .reduce((a, b) => a + b, 0);

  console.log("\nChanges:");
  console.table(
    result.changes.map((c) => ({
      WO: c.workOrderNumber,
      Center: c.workCenterId,
      OriginalStart: c.originalStart,
      NewStart: c.newStart,
      NewEnd: c.newEnd,
      DeltaMin: c.deltaMinutes,
    }))
  );

  console.log(`Total positive delay introduced: ${totalDelay} minutes`);

  console.log("\nExplanations:");
  result.changes.forEach((change) => {
    console.log(`- ${change.workOrderNumber}: ${change.explanation.join(" ")}`);
  });
}

console.log("\nFinished running demo scenarios.");
