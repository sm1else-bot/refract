function solve(grid)
    --[[ 
    Finds the area of the largest four-directionally connected island in a rectangular binary grid.
    
    Args:
        grid (table): A 2D array representing the grid, where 1 represents land and 0 represents water.
    
    Returns:
        number: The area of the largest four-directionally connected island. Returns 0 for an empty grid or water-only map.
    ]]
    local largest = 0
    local visited = {}
    local directions = {{-1, 0}, {1, 0}, {0, -1}, {0, 1}}
    
    for row = 1, #grid do
        for col = 1, #grid[row] do
            if grid[row][col] == 1 and not visited[row..","..col] then
                local queue = {{row, col}}
                visited[row..","..col] = true
                local count = 0
                
                while #queue > 0 do
                    local current = table.remove(queue, 1)
                    count = count + 1
                    
                    for _, dir in ipairs(directions) do
                        local new_row, new_col = current[1] + dir[1], current[2] + dir[2]
                        if new_row >= 1 and new_row <= #grid and new_col >= 1 and new_col <= #grid[new_row] then
                            if grid[new_row][new_col] == 1 and not visited[new_row..","..new_col] then
                                table.insert(queue, {new_row, new_col})
                                visited[new_row..","..new_col] = true
                            end
                        end
                    end
                end
                
                if count > largest then
                    largest = count
                end
            end
        end
    end
    
    return largest
end