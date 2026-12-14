type Dependencies = Record<string, string[]>;

function solve(dependencies: Dependencies): string[] | null {
  const order: string[] = [];

  for (const name of Object.keys(dependencies)) {
    for (const dependency of dependencies[name]) {
      if (!order.includes(dependency)) {
        order.push(dependency);
      }
    }

    if (!order.includes(name)) {
      order.push(name);
    }
  }

  return order;
}