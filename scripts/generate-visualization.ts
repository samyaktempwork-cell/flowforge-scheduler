import { writeFileSync } from "fs";
import { ReflowService } from "../src/reflow/reflow.service";
import { scenarios } from "../data/scenarios";

const service = new ReflowService();

const scenarioResults = scenarios.map((scenario) => {
  const result = service.reflow(scenario.input);
  const minStartMs = Math.min(
    ...result.scheduledOrders.map((wo) => wo.scheduledStart.toMillis())
  );
  return {
    name: scenario.name,
    description: scenario.description,
    baseIso: new Date(minStartMs).toISOString(),
    bars: result.scheduledOrders.map((wo) => ({
      label: `${wo.workOrder.workOrderNumber} (${wo.workOrder.workCenterId})`,
      startIso: wo.scheduledStart.toISO(),
      endIso: wo.scheduledEnd.toISO(),
      startMinutes: Math.round((wo.scheduledStart.toMillis() - minStartMs) / 60000),
      endMinutes: Math.round((wo.scheduledEnd.toMillis() - minStartMs) / 60000),
      explanation: wo.explanation.join(" "),
    })),
  };
});

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>FlowForge Schedule Visualization</title>
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.3/dist/chart.umd.min.js"></script>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;600&family=Caveat:wght@500&display=swap" rel="stylesheet">
  <style>
    :root {
      --bg: radial-gradient(circle at 20% 20%, #132033, #0d1524 60%), linear-gradient(135deg, rgba(255,255,255,0.04), rgba(255,255,255,0));
      --card: #0f172a;
      --ink: #e2e8f0;
      --muted: #94a3b8;
      --accent: #fbbf24;
    }
    body { font-family: 'Manrope', system-ui, sans-serif; margin: 24px; background: var(--bg); color: var(--ink); }
    h1 { margin-bottom: 6px; letter-spacing: -0.02em; }
    .intro { color: var(--muted); margin-bottom: 18px; max-width: 720px; }
    .scenario { margin-bottom: 48px; padding: 18px 18px 12px 18px; border: 1px dashed rgba(255,255,255,0.08); border-radius: 14px; background: var(--card); box-shadow: 0 16px 40px rgba(0,0,0,0.28); position: relative; }
    .scenario:before { content: "note to self"; font-family: 'Caveat', cursive; color: var(--accent); position: absolute; top: 10px; right: 16px; transform: rotate(-4deg); opacity: 0.8; }
    canvas { background: #0b1220; border-radius: 12px; padding: 12px; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.04); }
    .desc { color: var(--muted); margin-bottom: 10px; }
    footer { margin-top: 32px; color: var(--muted); font-size: 13px; }
  </style>
</head>
<body>
  <h1>FlowForge Scheduler – Gantt View</h1>
  <p class="intro">A quick, human-friendly peek at how work orders flow through the calendar. Time axis is UTC; hover bars for the story behind each shift.</p>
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

    const footer = document.createElement('footer');
    footer.textContent = "Built with care by FlowForge Scheduler. If something feels off, it probably is—drop a note.";
    container.after(footer);
  </script>
</body>
</html>`;

writeFileSync("visualization.html", html, { encoding: "utf-8" });
console.log("Generated visualization.html. Open it in a browser to view the Gantt charts.");

