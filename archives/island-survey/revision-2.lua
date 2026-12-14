function solve(grid)
    if #grid == 0 or #grid[1] == 0 then return 0 end
    local largest = 0
    local visited = {}
    for i = 1, #grid do
        visited[i] = {}
        for j = 1, #grid[i] do
            visited[i][j] = false
        end
    end
    for row = 1, #grid do
        for col = 1, #grid[row] do
            if grid[row][col] == 1 and not visited[row][col] then
                local queue = {{row, col}}
                visited[row][col] = true
                local count = 0
                while #queue > 0 do
                    local cell = table.remove(queue, 1)
                    count = count + 1
                    local directions = {{-1, 0}, {1, 0}, {0, -1}, {0, 1}}
                    for _, dir in ipairs(directions) do
                        local newRow, newCol = cell[1] + dir[1], cell[2] + dir[2]
                        if newRow >= 1 and newRow <= #grid and newCol >= 1 and newCol <= #grid[newRow] and grid[newRow][newCol] == 1 and not visited[newRow][newCol] then
                            table.insert(queue, {newRow, newCol})
                            visited[newRow][newCol] = true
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