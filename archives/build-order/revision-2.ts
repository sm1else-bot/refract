type Dependencies = Record<string, string[]>;

function solve(dependencies: Dependencies): string[] | null {
  const inDegree: Record<string, number> = {};
  const graph: Record<string, string[]> = {};
  const order: string[] = [];

  // Initialize inDegree and graph
  for (const name of Object.keys(dependencies)) {
    if (!inDegree[name]) inDegree[name] = 0;
    if (!graph[name]) graph[name] = [];

    for (const dependency of [...new Set(dependencies[name])]) {
      if (!inDegree[dependency]) inDegree[dependency] = 0;
      if (!graph[dependency]) graph[dependency] = [];

      inDegree[name]++;
      graph[dependency].push(name);
    }
  }

  // Initialize queue with nodes having zero in-degree
  const queue: string[] = Object.keys(inDegree).filter(node => inDegree[node] === 0).sort();

  // Process nodes in the queue
  while (queue.length > 0) {
    const node = queue.shift()!;
    order.push(node);

    for (const neighbor of graph[node]) {
      inDegree[neighbor]--;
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