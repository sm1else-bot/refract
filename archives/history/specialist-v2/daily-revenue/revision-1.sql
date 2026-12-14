/*
 * Retrieves daily and cumulative revenue from records.
 * Groups transactions by day, sums their cents, and calculates a running total.
 * Returns rows ordered by day in ascending order, including days with zero net revenue.
 */
SELECT
    json_extract(data, '$.day') AS day,
    SUM(json_extract(data, '$.cents')) AS dailyCents,
    SUM(SUM(json_extract(data, '$.cents'))) OVER (ORDER BY json_extract(data, '$.day')) AS cumulativeCents
FROM
    records
GROUP BY
    json_extract(data, '$.day')
ORDER BY
    day ASC;