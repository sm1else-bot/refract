function solve(command)
    local tokens = {}
    for word in string.gmatch(command, "%S+") do
        table.insert(tokens, word)
    end
    return tokens
end
