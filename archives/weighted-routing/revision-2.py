import heapq
def solve(edges, start, target):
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