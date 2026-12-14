SELECT json_extract(data, '$.sku') AS sku,
       SUM(json_extract(data, '$.delta')) AS quantity
FROM records
GROUP BY sku;