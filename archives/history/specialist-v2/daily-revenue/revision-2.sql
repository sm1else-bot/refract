/*
 * Retrieves daily and cumulative revenue from records.
 * Groups transactions by day, sums their cents, and calculates a running total.
 * Returns rows ordered by day in ascending order, including days with zero net revenue.
 */
WITH daily_revenue AS (
    SELECT
        json_extract(data, '$.day') AS day,
        SUM(json_extract(data, '$.cents')) AS dailyCents
    FROM
        records
    GROUP BY
        json_extract(data, '$.day')
)
SELECT
    day,
    dailyCents,
    SUM(dailyCents) OVER (ORDER BY day) AS cumulativeCents
FROM
    daily_revenue
ORDER BY
    day ASC;