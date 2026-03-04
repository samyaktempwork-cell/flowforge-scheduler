# FlowForge Scheduler (Technical Test)

Production schedule reflow service in TypeScript that respects dependencies, work-center conflicts, shifts (including cross-midnight), and maintenance windows. Built to satisfy `BE-technical-test.md`.

## Prerequisites
- Node.js 18+

## Setup
```bash
npm install
```

## Run demo scenarios
Runs all bundled scenarios and prints the updated schedule with explanations.
```bash
npm run demo
```

## Visualize schedules (quick Gantt)
Generate `visualization.html` with Chart.js Gantt-style bars and auto-open it in your default browser.
```bash
npm run visualize
```

## Tests
Automated Vitest suite covers dependency ordering, overlap prevention, maintenance pauses, cross-midnight shifts, weekend dark days, and failure cases.
```bash
npm test
```

## CLI
```bash
npm run cli -- run --scenario="Delay Cascade"
npm run cli -- validate --scenario="Weekend Skip"
```

## Project layout
- `src/reflow/reflow.service.ts` — core reflow algorithm (DAG-driven with priority queue).
- `src/reflow/constraint-checker.ts` — cycle detection and validation helpers.
- `src/utils/dag.ts` — reusable DAG cycle + topo helpers.
- `src/utils/metrics.ts` — delay, makespan, and utilization metrics.
- `src/utils/date-utils.ts` — Luxon-based time utilities.
- `data/scenarios.ts` — five runnable sample scenarios (cross-midnight, weekend skip included).
- `tests/reflow.test.ts` / `tests/reflow-negative.test.ts` — automated coverage for behaviors and failure modes.
- `docs/ai-prompts.md` — log for AI-assisted work.

## Algorithm outline
1. **Cycle check + topo order**: Detect cycles, then process work orders in dependency-safe order.
2. **Earliest feasible start**: `candidateStart = max(originalStart, latestParentEnd, centerNextAvailable)`.
3. **Shift alignment**: Non-maintenance orders align to the next shift start that isn’t in maintenance.
4. **Calendar-aware duration**: Consume `durationMinutes (+ setup)` across shift windows, skipping maintenance; work pauses outside shifts and resumes next window (supports cross-midnight).
5. **Center availability update**: Each scheduled order moves the center’s next-available time forward to prevent overlaps.
6. **Change tracking & metrics**: Record per-order deltas, explanations, and overall metrics (total delay, makespan, average center utilization).

## Sample scenarios (what to look for)
- **Delay Cascade**: Upstream overrun pushes two dependent jobs; `WO-101` moves to 11:00 UTC.
- **Maintenance Interruption**: `WO-200` pauses for a maintenance window and resumes next shift; `WO-201` waits.
- **Center Conflict**: Overlapping independent jobs queue back-to-back on the same center.
- **Night Shift Crossover**: Cross-midnight shift rolls work seamlessly across days.
- **Weekend Skip**: Plant runs Tue–Sat; Saturday maintenance and Sunday/Monday dark days are respected.

## Metrics
Each schedule includes `metrics`: `totalDelayMinutes`, `makespanMinutes`, `avgCenterUtilization`. Extend as needed for KPIs like lateness or idle time.

## Loom demo
Record a 5–10 minute Loom walking through `npm run demo`, test results, visualization, and a brief code tour. (Add the link here when recorded.)

## Future improvements (@upgrade ideas)
- Heuristics to minimize total delay or center idle time.
- Richer reporting: per-center idle, lateness vs due dates, scenario comparison.
- More infeasible-case surfacing with guided fixes.
