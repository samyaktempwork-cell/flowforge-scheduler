/**
 * Lightweight DAG helpers used by the scheduler.
 */
export type Adjacency = Record<string, string[]>;

/**
 * Detect a cycle in a directed graph. Returns the cycle path if found, otherwise null.
 */
export const findCycle = (graph: Adjacency): string[] | null => {
  const visited = new Set<string>();
  const stack = new Set<string>();
  const path: string[] = [];

  const dfs = (node: string): boolean => {
    if (stack.has(node)) {
      path.push(node);
      return true;
    }
    if (visited.has(node)) return false;
    visited.add(node);
    stack.add(node);
    for (const neighbor of graph[node] ?? []) {
      if (dfs(neighbor)) {
        path.push(node);
        return true;
      }
    }
    stack.delete(node);
    return false;
  };

  for (const node of Object.keys(graph)) {
    if (dfs(node)) {
      return path.reverse();
    }
  }
  return null;
};

/**
 * Topologically sort a DAG using Kahn's algorithm.
 */
export const topoSort = (graph: Adjacency): string[] => {
  const inDegree = new Map<string, number>();
  Object.entries(graph).forEach(([node, neighbors]) => {
    if (!inDegree.has(node)) inDegree.set(node, 0);
    neighbors.forEach((n) => inDegree.set(n, (inDegree.get(n) ?? 0) + 1));
  });

  const queue: string[] = [];
  inDegree.forEach((deg, node) => {
    if (deg === 0) queue.push(node);
  });

  const ordered: string[] = [];
  while (queue.length) {
    const node = queue.shift()!;
    ordered.push(node);
    for (const neighbor of graph[node] ?? []) {
      const next = (inDegree.get(neighbor) ?? 1) - 1;
      inDegree.set(neighbor, next);
      if (next === 0) queue.push(neighbor);
    }
  }
  return ordered;
};
