import heapq

def solve(edges, start, target):
    """Find the minimum total cost from start to target in a directed graph with nonnegative weights.

    Args:
        edges: List of tuples representing directed edges as (source, destination, cost).
        start: Starting node.
        target: Target node.

    Returns:
        int: Minimum cost from start to target, or -1 if unreachable.
    """
    if start == target:
        return 0

    graph = {}
    for a, b, cost in edges:
        graph.setdefault(a, []).append((b, cost))

    heap = [(0, start)]
    seen = set()

    while heap:
        cost, node = heapq.heappop(heap)
        if node == target:
            return cost
        if node in seen:
            continue
        seen.add(node)
        for nxt, weight in graph.get(node, []):
            if nxt not in seen:
                heapq.heappush(heap, (cost + weight, nxt))

    return -1