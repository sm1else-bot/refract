function solve(grid)
    local largest = 0
    for row = 1, #grid do
        local count = 0
        for col = 1, #grid[row] do
            if grid[row][col] == 1 then
                count = count + 1
            end
        end
        if count > largest then
            largest = count
        end
    end
    return largest
end