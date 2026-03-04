# Prompt: Visualization decisions
- Needed lightweight Gantt without build tooling: used Chart.js UMD + linear axis (minutes from scenario base).
- Removed date adapter dependency to avoid CDN 404s and simplify.
- Tooltips show ISO start/end + explanation; palette rotates by work order.
