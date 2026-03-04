# Prompt: Edge cases & validations
- Dependency cycles: detect and fail fast with cycle path.
- Overlaps: per-center sorted check to ensure no concurrent jobs.
- Maintenance: treat as blocked intervals; resume after end.
- Shifts: daily windows; if no window found in 8 days => error.
- Impossible scenarios: would throw from shift search or topo failure.
