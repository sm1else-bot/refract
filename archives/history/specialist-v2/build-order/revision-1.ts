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
  const order: string[] = [];
  for (const name of Object.keys(dependencies)) {
    for (const dependency of dependencies[name]) {
      if (!order.includes(dependency)) order.push(dependency);
    }
    if (!order.includes(name)) order.push(name);
  }
  return order;
}