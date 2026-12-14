function solve(capacity, operations) {
  const cache = new Map();
  const output = [];

  for (const [operation, key, value] of operations) {
    if (operation === 'put') {
      cache.set(key, value);
      if (cache.size > capacity) {
        cache.delete(cache.keys().next().value);
      }
    } else {
      output.push(cache.get(key) || -1);
    }
  }

  return output;
}