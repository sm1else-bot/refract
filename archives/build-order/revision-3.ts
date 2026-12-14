type Dependencies = Record<string, string[]>;

/**
 * Solves the topological sorting problem for build targets and their dependencies.
 * Returns a topological order of build targets and their dependencies, including referenced leaf targets absent as keys.
 * When several targets are ready, chooses the lexicographically smallest target at each step (Kahn ordering).
 * Returns null for any cycle, including self-dependencies. Deduplicates repeated edges; does not mutate input.
 *
 * @param dependencies - A record of build targets and their dependencies.
 * @returns A topological order of build targets or null if a cycle is detected.
 */
function solve(dependencies: Dependencies): string[] | null {
  // Initialize in-degree and adjacency list for the graph
  const inDegree: Record<string, number> = {};
  const graph: Record<string, string[]> = {};
  const order: string[] = [];

  // Initialize inDegree and graph
  for (const name of Object.keys(dependencies)) {
    // Ensure the current node is initialized in inDegree and graph
    if (!inDegree[name]) inDegree[name] = 0;
    if (!graph[name]) graph[name] = [];

    // Process each dependency of the current node
    for (const dependency of [...new Set(dependencies[name])]) {
      // Ensure the dependency is initialized in inDegree and graph
      if (!inDegree[dependency]) inDegree[dependency] = 0;
      if (!graph[dependency]) graph[dependency] = [];

      // Increment the in-degree of the current node and add an edge from the dependency to the current node
      inDegree[name]++;
      graph[dependency].push(name);
    }
  }

  // Initialize queue with nodes having zero in-degree
  const queue: string[] = Object.keys(inDegree).filter(node => inDegree[node] === 0).sort();

  // Process nodes in the queue
  while (queue.length > 0) {
    // Remove the first node from the queue and add it to the order
    const node = queue.shift()!;
    order.push(node);

    // Decrement the in-degree of each neighbor of the current node
    for (const neighbor of graph[node]) {
      inDegree[neighbor]--;
      // If the in-degree of the neighbor becomes zero, add it to the queue
      if (inDegree[neighbor] === 0) {
        queue.push(neighbor);
      }
    }

    // Sort the queue to ensure lexicographical order
    queue.sort();
  }

  // Check for cycles
  if (order.length !== Object.keys(inDegree).length) {
    return null;
  }

  return order;
}