SELECT json_extract(data, '$.sku') AS sku,
       MAX(json_extract(data, '$.delta')) AS quantity
FROM records
GROUP BY sku;
