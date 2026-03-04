import { writeFileSync } from "fs";
import { ReflowService } from "../src/reflow/reflow.service";
import { scenarios } from "../data/scenarios";

const service = new ReflowService();

const scenarioResults = scenarios.map((scenario) => {
  const result = service.reflow(scenario.input);
  const minStartMs = Math.min(
    ...result.updatedWorkOrders.map((wo) => wo.scheduledStart.toMillis())
  );
  return {
    name: scenario.name,
    description: scenario.description,
    baseIso: new Date(minStartMs).toISOString(),
    bars: result.updatedWorkOrders.map((wo) => ({
      label: `${wo.data.workOrderNumber} (${wo.data.workCenterId})`,
      startIso: wo.scheduledStart.toISO(),
      endIso: wo.scheduledEnd.toISO(),
      startMinutes: Math.round((wo.scheduledStart.toMillis() - minStartMs) / 60000),
      endMinutes: Math.round((wo.scheduledEnd.toMillis() - minStartMs) / 60000),
      explanation: wo.scheduleExplanation.join(" "),
    })),
  };
});

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>FlowForge Schedule Visualization</title>
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.3/dist/chart.umd.min.js"></script>
  <style>
    body { font-family: Arial, sans-serif; margin: 24px; background: #0f172a; color: #e2e8f0; }
    h1 { margin-bottom: 4px; }
    .scenario { margin-bottom: 48px; padding: 16px; border: 1px solid #334155; border-radius: 12px; background: #111827; box-shadow: 0 10px 30px rgba(0,0,0,0.35); }
    canvas { background: #0b1220; border-radius: 12px; padding: 12px; }
    .desc { color: #94a3b8; margin-bottom: 12px; }
  </style>
</head>
<body>
  <h1>FlowForge Scheduler – Gantt View</h1>
  <p class="desc">Quick visual of rescheduled work orders. Time axis in UTC. Hover a bar for explanations.</p>
  <div id="container"></div>
  <script>
    const scenarioResults = ${JSON.stringify(scenarioResults, null, 2)};

    const container = document.getElementById('container');

    const palette = ['#38bdf8', '#f472b6', '#a5b4fc', '#f59e0b', '#34d399', '#fb7185'];

    scenarioResults.forEach((scenario, idx) => {
      const wrapper = document.createElement('div');
      wrapper.className = 'scenario';
      const title = document.createElement('h2');
      title.textContent = scenario.name;
      const desc = document.createElement('div');
      desc.className = 'desc';
      desc.textContent = scenario.description;
      const canvas = document.createElement('canvas');
      canvas.height = 60 + scenario.bars.length * 32;
      wrapper.appendChild(title);
      wrapper.appendChild(desc);
      wrapper.appendChild(canvas);
      container.appendChild(wrapper);

      if (scenario.bars.length === 0) {
        const note = document.createElement('div');
        note.textContent = 'No bars to display.';
        wrapper.appendChild(note);
        return;
      }

      const baseMs = Date.parse(scenario.baseIso);
      const labels = scenario.bars.map(b => b.label);
      const data = scenario.bars.map((b, i) => {
        return {
          x: [b.startMinutes, b.endMinutes],
          y: b.label,
          startIso: b.startIso,
          endIso: b.endIso,
          backgroundColor: palette[i % palette.length],
          borderColor: '#0ea5e9',
          borderWidth: 1,
          explanation: b.explanation
        };
      });

      const ctx = canvas.getContext('2d');
      if (typeof window !== 'undefined' && window.Chart) {
        const ChartLib = window.Chart;
        if (ChartLib.register && ChartLib.registerables) {
          ChartLib.register(...ChartLib.registerables);
        }
        new ChartLib(ctx, {
          type: 'bar',
          data: {
            labels,
          datasets: [{
            label: 'Scheduled window',
            data,
            parsing: {
              xAxisKey: 'x',
                yAxisKey: 'y'
              },
              borderSkipped: false
            }]
          },
          options: {
            indexAxis: 'y',
            datasets: { bar: { borderRadius: 6 } },
            scales: {
              x: {
                type: 'linear',
                ticks: {
                  color: '#cbd5e1',
                  callback: (value) => {
                    const dt = new Date(baseMs + Number(value) * 60000);
                    return dt.toISOString().slice(5, 16).replace('T', ' ');
                  }
                },
                grid: { color: '#1f2937' },
                title: { display: true, text: 'UTC time', color: '#cbd5e1' }
              },
              y: {
                ticks: { color: '#cbd5e1' },
                grid: { display: false }
              }
            },
              plugins: {
              tooltip: {
                callbacks: {
                  label: ctx => {
                    const d = ctx.raw;
                    const base = baseMs;
                    return [
                      'Start: ' + (d.startIso || new Date(base + d.x[0]*60000).toISOString()),
                      'End:   ' + (d.endIso || new Date(base + d.x[1]*60000).toISOString()),
                      'Why: ' + d.explanation
                    ];
                  }
                }
              },
              legend: { display: false },
              title: { display: false }
            }
          }
        });
      }
    });
  </script>
</body>
</html>`;

writeFileSync("visualization.html", html, { encoding: "utf-8" });
console.log("Generated visualization.html. Open it in a browser to view the Gantt charts.");
