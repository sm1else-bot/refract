--- Tokenizes a command string into an ordered array of argument strings.
--- Whitespace separates tokens outside quotes.
--- Single and double quotes group text and are removed; adjacent quoted/unquoted fragments form one token.
--- Preserves explicitly empty quoted arguments.
--- A backslash escapes the next character everywhere except within single quotes.
--- Returns the string ERROR for unmatched quotes or a trailing escape.
---
--- @param command string The command string to tokenize.
--- @return table|string An ordered array of argument strings or the string ERROR for unmatched quotes or a trailing escape.
function solve(command)
    local tokens = {}
    local i = 1
    local len = #command
    local in_quote = false
    local quote_char = nil
    local in_escape = false
    local current_token = {}

    while i <= len do
        local char = command:sub(i, i)
        if in_escape then
            table.insert(current_token, char)
            in_escape = false
        elseif char == '\\' then
            in_escape = true
        elseif char == '"' or char == "'" then
            if in_quote and char == quote_char then
                in_quote = false
                quote_char = nil
            elseif not in_quote then
                in_quote = true
                quote_char = char
            else
                table.insert(current_token, char)
            end
        elseif char:match("%s") and not in_quote then
            if #current_token > 0 then
                table.insert(tokens, table.concat(current_token))
                current_token = {}
            end
        else
            table.insert(current_token, char)
        end
        i = i + 1
    end

    if in_quote or in_escape then
        return "ERROR"
    end

    if #current_token > 0 then
        table.insert(tokens, table.concat(current_token))
    end

    return tokens
end