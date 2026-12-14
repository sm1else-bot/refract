type Dependencies = Record<string, string[]>;

/**
 * Performs a topological sort on the given dependencies using Kahn's algorithm.
 * @param dependencies - An object where keys are node names and values are arrays of their dependencies.
 * @returns A lexicographically ordered array of nodes in topological order, or null if a cycle is detected.
 */
function solve(dependencies: Dependencies): string[] | null {
  const inDegree: Record<string, number> = {};
  const graph: Record<string, string[]> = {};
  const nodes = new Set<string>();

  // Initialize inDegree and graph, and collect all nodes
  for (const [name, deps] of Object.entries(dependencies)) {
    nodes.add(name);
    for (const dep of deps) {
      nodes.add(dep);
      if (!graph[dep]) graph[dep] = [];
      graph[dep].push(name);
      inDegree[name] = (inDegree[name] || 0) + 1;
    }
  }

  // Initialize queue with nodes having zero in-degree
  const queue: string[] = [...nodes].filter(node => !inDegree[node]).sort();
  const order: string[] = [];

  // Process nodes in the queue
  while (queue.length > 0) {
    const node = queue.shift()!;
    order.push(node);

    // Reduce in-degree of adjacent nodes
    if (graph[node]) {
      for (const neighbor of graph[node]) {
        inDegree[neighbor]--;
        if (inDegree[neighbor] === 0) {
          queue.push(neighbor);
        }
      }
    }
  }

  // Check for cycles
  if (order.length !== nodes.size) {
    return null;
  }

  return order;
}