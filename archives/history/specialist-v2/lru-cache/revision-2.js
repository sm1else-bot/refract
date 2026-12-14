function solve(capacity, operations) {
  // Use a Map to store key-value pairs and maintain insertion order
  const cache = new Map();
  // Array to store the output of get operations
  const output = [];

  // Process each operation in the input array
  for (const [operation, key, value] of operations) {
    if (operation === 'put') {
      // Update or add the key-value pair to the cache
      cache.set(key, value);
      // If the cache exceeds its capacity, remove the least recently used item
      if (cache.size > capacity) {
        // Get the first key in the Map (least recently used)
        const leastRecentlyUsedKey = cache.keys().next().value;
        cache.delete(leastRecentlyUsedKey);
      }
    } else if (operation === 'get') {
      // Retrieve the value for the key, or -1 if the key is not found
      const result = cache.get(key);
      output.push(result !== undefined ? result : -1);
      // If the key was found, update its recency by re-inserting it
      if (result !== undefined) {
        cache.delete(key);
        cache.set(key, result);
      }
    }
  }

  // Return the output array containing the results of get operations
  return output;
}