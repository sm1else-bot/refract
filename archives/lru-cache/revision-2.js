function solve(capacity, operations) {
  const cache = new Map();
  const output = [];
  const head = { key: null, value: null, prev: null, next: null };
  const tail = { key: null, value: null, prev: head, next: null };
  head.next = tail;

  function removeNode(node) {
    node.prev.next = node.next;
    node.next.prev = node.prev;
  }

  function addToHead(node) {
    node.next = head.next;
    node.prev = head;
    head.next.prev = node;
    head.next = node;
  }

  for (const [operation, key, value] of operations) {
    if (operation === 'put') {
      if (cache.has(key)) {
        const node = cache.get(key);
        node.value = value;
        removeNode(node);
        addToHead(node);
      } else {
        if (cache.size >= capacity) {
          const lruNode = tail.prev;
          cache.delete(lruNode.key);
          removeNode(lruNode);
        }
        const newNode = { key, value, prev: null, next: null };
        cache.set(key, newNode);
        addToHead(newNode);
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