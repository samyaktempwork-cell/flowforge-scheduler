# Prompt: Algorithm design choices
- Goal: Reflow schedule respecting dependencies, shifts, maintenance, center capacity.
- Chosen approach: topological ordering + greedy earliest-feasible start per work center.
- Time handling: Luxon in code; pauses outside shifts/maintenance, consumes duration in chunks.
- Tie-breaker: stable sort by original start within topo layer to keep deterministic results.
- Trade-off: Not globally optimal for minimal total delay; acceptable for clarity and speed.
