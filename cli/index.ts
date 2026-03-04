#!/usr/bin/env node
import { ReflowService } from "../src/reflow/reflow.service";
import { scenarios } from "../data/scenarios";
import { validateScenarioInput } from "../src/utils/validation";
import { toCsv, toGanttJson } from "../src/utils/exporter";

type Command = "run" | "validate";

/** Parse CLI arguments of the form `run --scenario=<name>`. */
const parseArgs = (): { command: Command; scenario?: string | undefined } => {
  const [, , commandArg, ...rest] = process.argv;
  const command = (commandArg as Command) || "run";
  const scenarioFlag = rest.find((a) => a.startsWith("--scenario="));
  const scenario = scenarioFlag ? scenarioFlag.split("=")[1] : undefined;
  return { command, scenario };
};

/** Load a scenario by name, throwing if not found. */
const getScenario = (name?: string) => {
  if (!name) {
    throw new Error("Please provide --scenario=<name>.");
  }
  const scenario = scenarios.find((s) => s.name === name);
  if (!scenario) {
    throw new Error(`Scenario "${name}" not found. Available: ${scenarios.map((s) => s.name).join(", ")}`);
  }
  return scenario;
};

const main = () => {
  const { command, scenario: scenarioName } = parseArgs();
  const service = new ReflowService();

  switch (command) {
    case "validate": {
      const scenario = getScenario(scenarioName);
      const result = validateScenarioInput(scenario.input);
      if (result.valid) {
        console.log(`Scenario "${scenario.name}" is valid.`);
      } else {
        console.error(`Scenario "${scenario.name}" is invalid:`);
        result.errors.forEach((e) => console.error(`- ${e}`));
        process.exitCode = 1;
      }
      return;
    }
    case "run":
    default: {
      const scenario = getScenario(scenarioName);
      const schedule = service.reflow(scenario.input);
      console.log(`Ran scenario "${scenario.name}".`);
      console.log(`Scheduled ${schedule.scheduledOrders.length} orders with ${schedule.changes.length} change rows.`);
      console.log(
        `Metrics -> totalDelay: ${schedule.metrics.totalDelayMinutes} min, makespan: ${schedule.metrics.makespanMinutes} min, avgUtil: ${(
          schedule.metrics.avgCenterUtilization * 100
        ).toFixed(1)}%`
      );
      if (!schedule.constraintResult.valid) {
        console.warn("Constraint violations:");
        schedule.constraintResult.errors.forEach((e) => console.warn(`- ${e}`));
      }
      console.log("\nGantt JSON:");
      console.log(JSON.stringify(toGanttJson(schedule), null, 2));
      console.log("\nCSV:");
      console.log(toCsv(schedule));
      return;
    }
  }
};

main();
