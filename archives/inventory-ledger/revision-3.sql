/*
 * This SQL query aggregates the inventory movements for each SKU from the records table.
 * It extracts the SKU and delta values from the JSON data in each row, sums the deltas for each SKU,
 * and returns the SKUs with a non-zero final balance. The results are sorted by SKU in ascending order.
 *
 * Inputs:
 * - records: A table containing a column 'data' with JSON objects. Each JSON object contains 'sku' and 'delta' fields.
 *   - 'sku': A string representing the stock keeping unit.
 *   - 'delta': An integer representing the signed inventory movement.
 *
 * Outputs:
 * - sku: The stock keeping unit.
 * - quantity: The sum of all inventory movements for the SKU.
 *
 * The query excludes SKUs with a final balance of zero and sorts the results by SKU in ascending order.
 */
SELECT json_extract(data, '$.sku') AS sku, SUM(json_extract(data, '$.delta')) AS quantity FROM records GROUP BY sku HAVING SUM(json_extract(data, '$.delta')) != 0 ORDER BY sku ASC;