function solve(capacity, operations) {
  // Map to store key-node pairs for O(1) access
  const cache = new Map();
  // Array to store output values for get operations
  const output = [];
  // Dummy head and tail nodes to simplify edge cases in the doubly linked list
  const head = { key: null, value: null, prev: null, next: null };
  const tail = { key: null, value: null, prev: head, next: null };
  head.next = tail;

  // Remove a node from the doubly linked list
  function removeNode(node) {
    if (node.prev && node.next) {
      node.prev.next = node.next;
      node.next.prev = node.prev;
    }
  }

  // Add a node to the head of the doubly linked list (most recently used)
  function addToHead(node) {
    node.next = head.next;
    node.prev = head;
    head.next.prev = node;
    head.next = node;
  }

  // Process each operation in the input array
  for (const [operation, key, value] of operations) {
    if (operation === 'put') {
      // If the key already exists, update its value and move it to the head
      if (cache.has(key)) {
        const node = cache.get(key);
        node.value = value;
        removeNode(node);
        addToHead(node);
      } else {
        // If the cache is at capacity, remove the least recently used node
        if (cache.size >= capacity) {
          const lruNode = tail.prev;
          cache.delete(lruNode.key);
          removeNode(lruNode);
        }
        // Create a new node and add it to the head of the list
        const newNode = { key, value, prev: null, next: null };
        cache.set(key, newNode);
        addToHead(newNode);
      }
    } else {
      // For get operations, if the key exists, move the node to the head and push its value to the output
      if (cache.has(key)) {
        const node = cache.get(key);
        removeNode(node);
        addToHead(node);
        output.push(node.value);
      } else {
        // If the key doesn't exist, push -1 to the output
        output.push(-1);
      }
    }
  }

  // Return the output array containing values for get operations
  return output;
}