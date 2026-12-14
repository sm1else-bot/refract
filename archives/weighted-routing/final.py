import heapq


def solve(edges, start, target):
    """
    Find the minimum total cost from start to target in a directed graph with nonnegative weights.
    
    Uses Dijkstra's algorithm with a priority queue to efficiently find the shortest path.
    Handles cycles, zero weights, and parallel edges.
    
    Args:
        edges (list of tuples): A list of tuples representing the edges in the graph.
            Each tuple contains (source_node, destination_node, cost).
        start (any): The starting node.
        target (any): The target node.
    
    Returns:
        int: The minimum total cost from start to target if a path exists, -1 otherwise.
    """
    if start == target:
        return 0
    
    # Build the graph as an adjacency list
    graph = {}
    for a, b, cost in edges:
        graph.setdefault(a, []).append((b, cost))
    
    # Initialize the priority queue with the starting node and zero cost
    heap = [(0, start)]
    seen = set()
    
    while heap:
        # Pop the node with the smallest current cost from the priority queue
        cost, node = heapq.heappop(heap)
        
        # If the target node is reached, return the cost
        if node == target:
            return cost
        
        # Skip if the node has already been visited
        if node in seen:
            continue
        
        # Mark the node as visited
        seen.add(node)
        
        # Explore all neighbors of the current node
        for nxt, weight in graph.get(node, []):
            # Push the neighbor and the updated cost to the priority queue
            heapq.heappush(heap, (cost + weight, nxt))
    
    # If the target node is not reachable, return -1
    return -1