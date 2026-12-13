function solve(capacity, operations) {
  const cache = new Map();
  const output = [];
  const head = {};
  const tail = {};
  head.next = tail;
  tail.prev = head;

  function addToHead(node) {
    node.prev = head;
    node.next = head.next;
    head.next.prev = node;
    head.next = node;
  }

  function removeNode(node) {
    node.prev.next = node.next;
    node.next.prev = node.prev;
  }

  for (const [operation, key, value] of operations) {
    if (operation === 'put') {
      if (cache.has(key)) {
        const node = cache.get(key);
        node.value = value;
        removeNode(node);
        addToHead(node);
      } else {
        const node = { key, value };
        cache.set(key, node);
        addToHead(node);
        if (cache.size > capacity) {
          const lruNode = tail.prev;
          removeNode(lruNode);
          cache.delete(lruNode.key);
        }
      }
    } else {
      if (cache.has(key)) {
        const node = cache.get(key);
        removeNode(node);
        addToHead(node);
        output.push(node.value);
      } else {
        output.push(-1);
      }
    }
  }
  return output;
}