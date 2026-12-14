def solve(edges, start, target):
    graph = {}
    for a, b, cost in edges:
        graph.setdefault(a, []).append((b, cost))
    queue = [(start, 0)]
    seen = set()
    while queue:
        node, cost = queue.pop(0)
        if node == target:
            return cost
        if node in seen:
            continue
        seen.add(node)
        for nxt, weight in graph.get(node, []):
            queue.append((nxt, cost + weight))
    return -1
