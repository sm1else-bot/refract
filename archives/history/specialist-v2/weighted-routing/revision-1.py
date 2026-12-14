def solve(edges, start, target):
    """Find the minimum total cost from start to target in a directed graph with nonnegative weights.

    Args:
        edges: List of tuples representing the graph edges as (source, destination, cost).
        start: The starting node.
        target: The target node.

    Returns:
        int: The minimum total cost from start to target, or -1 if unreachable.
    """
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