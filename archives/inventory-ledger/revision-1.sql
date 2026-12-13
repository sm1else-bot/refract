-- solve: Returns [sku, quantity] rows for non-zero balances, sorted by SKU.
-- Input: records(data TEXT) table with JSON objects.
-- Output: Rows of [sku, quantity] arrays.
SELECT json_extract(data, '$.sku') AS sku,
       SUM(json_extract(data, '$.delta')) AS quantity
FROM records
GROUP BY sku
HAVING SUM(json_extract(data, '$.delta')) != 0
ORDER BY sku ASC;