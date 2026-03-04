# FlowForge Scheduler (Technical Test)

Production schedule reflow service in TypeScript that respects dependencies, work‑center conflicts, shifts, and maintenance windows. Matches the requirements in `BE-technical-test.md`.

## Prerequisites
- Node.js 18+

## Setup
```bash
npm install
```

## Run demo scenarios
Runs all bundled scenarios (delay cascade, maintenance interruption, center conflict) and prints the updated schedule with explanations.
```bash
npm run demo
```

## Visualize schedules (quick Gantt)
Generate `visualization.html` with Chart.js Gantt-style bars for each scenario; open the file in your browser.
```bash
npm run visualize
open visualization.html   # on macOS, or start visualization.html on Windows
```

## Submission
- Loom demo: _add link here after recording_
- Repo: _add public Git URL here_
- Last verified: `npm run demo`, `npm test`, `npm run visualize` on 2026-03-04 (UTC+5:30).
- Artifacts: sample scenarios (`data/`), visualization (`visualization.html` generated), prompt notes (`prompts/`).

## Tests
Uses Vitest to assert dependency ordering, absence of overlaps, and maintenance handling.
```bash
npm test
```

## Project layout
- `src/reflow/reflow.service.ts` — core reflow algorithm.
- `src/reflow/constraint-checker.ts` — cycle detection and validation helpers.
- `src/utils/date-utils.ts` — Luxon-based time utilities.
- `data/scenarios.ts` — three runnable sample scenarios.
- `tests/reflow.test.ts` — automated coverage for key behaviors.

## Algorithm outline
1. **Cycle check + topo order**: Detect cycles, then process work orders in topological order (stable-sorted by original start for determinism).
2. **Earliest feasible start**: For each order, compute `candidateStart = max(originalStart, latestParentEnd, centerNextAvailable)`.
3. **Shift alignment**: Non-maintenance orders align to the next shift start that isn’t in maintenance (`alignToNextWork`).
4. **Calendar-aware duration**: Consume `durationMinutes (+ setup)` across shift windows, skipping maintenance blocks; work pauses outside shifts and resumes in the next available window.
5. **Center availability update**: Each scheduled order moves the work center’s next-available time forward, preventing overlaps.
6. **Change tracking**: Record per-order deltas and concise explanations (dependency delay, queueing, calendar shifts).

## Sample scenarios (what to look for)
- **Delay Cascade**: Upstream overrun pushes two dependent jobs; start of `WO-101` moves to 11:00 UTC, `WO-102` follows.
- **Maintenance Interruption**: `WO-200` pauses 10:00–12:00 maintenance and finishes next day at 07:00 UTC; downstream `WO-201` waits.
- **Center Conflict**: Overlapping independent jobs on the same center are queued back-to-back to remove conflict.

## Loom demo
Record a 5–10 minute Loom walking through `npm run demo`, the outputs for all scenarios, and a brief code tour. (Add the link here when recorded.)

## Future improvements (@upgrade markers to add if time-boxed)
- Optimization for minimal total delay (rather than greedy earliest-start).
- Richer reporting: utilization metrics, idle time, delay totals.
- Additional edge-case scenarios: cross-midnight shifts, impossible schedules with clear failure reasons.
