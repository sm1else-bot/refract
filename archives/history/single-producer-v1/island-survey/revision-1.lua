function solve(grid)
    -- Check for empty grid or water-only map
    if not grid or #grid == 0 or #grid[1] == 0 then return 0 end

    local largest = 0
    local rows, cols = #grid, #grid[1]
    local visited = {}

    -- Initialize visited table
    for i = 1, rows do
        visited[i] = {}
        for j = 1, cols do
            visited[i][j] = false
        end
    end

    -- Directions for four-directional movement
    local directions = {{-1, 0}, {1, 0}, {0, -1}, {0, 1}}

    -- Iterate through each cell in the grid
    for i = 1, rows do
        for j = 1, cols do
            if grid[i][j] == 1 and not visited[i][j] then
                local queue = {{i, j}}
                visited[i][j] = true
                local count = 0

                -- Process each cell in the queue
                while #queue > 0 do
                    local cell = table.remove(queue, 1)
                    count = count + 1

                    -- Check all four directions
                    for _, dir in ipairs(directions) do
                        local ni, nj = cell[1] + dir[1], cell[2] + dir[2]

                        -- Check if the neighboring cell is within bounds and is land
                        if ni >= 1 and ni <= rows and nj >= 1 and nj <= cols and grid[ni][nj] == 1 and not visited[ni][nj] then
                            table.insert(queue, {ni, nj})
                            visited[ni][nj] = true
                        end
                    end
                end

                -- Update the largest island found
                if count > largest then largest = count end
            end
        end
    end

    return largest
end
