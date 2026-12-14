type Dependencies = Record<string, string[]>;

/**
 * Returns a topological order of build targets and their dependencies, including referenced leaf targets absent as keys.
 * When several targets are ready, chooses the lexicographically smallest target at each step (Kahn ordering).
 * Returns null for any cycle, including self-dependencies. Deduplicates repeated edges; does not mutate input.
 *
 * @param dependencies - A record of build targets and their dependencies.
 * @returns A topological order of build targets and their dependencies, or null if a cycle is detected.
 */
function solve(dependencies: Dependencies): string[] | null {
  // Initialize in-degree count and adjacency list for the graph
  const inDegree: Record<string, number> = {};
  const graph: Record<string, Set<string>> = {};
  const allNodes = new Set<string>();

  // Build the graph and calculate in-degree for each node
  for (const node of Object.keys(dependencies)) {
    allNodes.add(node);
    if (!graph[node]) graph[node] = new Set<string>();
    for (const neighbor of dependencies[node]) {
      allNodes.add(neighbor);
      if (!graph[neighbor]) graph[neighbor] = new Set<string>();
      if (!graph[node].has(neighbor)) {
        graph[node].add(neighbor);
        inDegree[neighbor] = (inDegree[neighbor] || 0) + 1;
      }
    }
  }

  // Initialize queue with nodes having zero in-degree
  const queue: string[] = [];
  for (const node of allNodes) {
    if (!inDegree[node]) {
      queue.push(node);
    }
  }
  queue.sort();

  const order: string[] = [];

  // Process nodes in the queue
  while (queue.length > 0) {
    const node = queue.shift()!;
    order.push(node);

    // Decrement in-degree for each neighbor and add to queue if in-degree becomes zero
    for (const neighbor of graph[node] || []) {
      inDegree[neighbor]--;
      if (inDegree[neighbor] === 0) {
        queue.push(neighbor);
      }
    }
    queue.sort();
  }

  // Check for cycles
  if (order.length !== allNodes.size) {
    return null;
  }

  return order;
}