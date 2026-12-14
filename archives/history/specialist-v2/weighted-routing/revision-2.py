import heapq
def solve(edges, start, target):    """Find the minimum total cost from start to target in a directed graph with nonnegative weights.

    Args:
        edges: List of tuples representing the graph edges as (source, destination, cost).
        start: The starting node.
        target: The target node.

    Returns:
        int: The minimum total cost from start to target, or -1 if unreachable.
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
            heapq.heappush(heap, (cost + weight, nxt))
    return -1