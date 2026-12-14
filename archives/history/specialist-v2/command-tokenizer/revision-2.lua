--- Tokenizes a command string into an ordered array of argument strings.
--- Whitespace separates tokens outside quotes.
--- Single and double quotes group text and are removed; adjacent quoted/unquoted fragments form one token.
--- Preserves explicitly empty quoted arguments.
--- A backslash escapes the next character everywhere except within single quotes.
--- Returns the string ERROR for unmatched quotes or a trailing escape.
---
-- @param command string: The command string to tokenize.
-- @return table|string: An array of tokens or the string ERROR for unmatched quotes or a trailing escape.
function solve(command)
    local tokens = {}
    local i = 1
    local len = #command
    local in_single_quote = false
    local in_double_quote = false
    local escaped = false
    local token = ""

    while i <= len do
        local char = command:sub(i, i)

        if escaped then
            token = token .. char
            escaped = false
            i = i + 1
        elseif char == "\\" and not in_single_quote then
            escaped = true
            i = i + 1
        elseif char == "'" and not in_double_quote then
            in_single_quote = not in_single_quote
            i = i + 1
        elseif char == '"' and not in_single_quote then
            in_double_quote = not in_double_quote
            i = i + 1
        elseif char:match("%s") and not in_single_quote and not in_double_quote then
            if token ~= "" then
                table.insert(tokens, token)
                token = ""
            end
            i = i + 1
        else
            token = token .. char
            i = i + 1
        end
    end

    if in_single_quote or in_double_quote or escaped then
        return "ERROR"
    end

    if token ~= "" then
        table.insert(tokens, token)
    end

    return tokens
end