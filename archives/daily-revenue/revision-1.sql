-- Calculate cumulative revenue from daily transactions, including negative refunds.
-- The query groups transactions by day, sums their cents, and calculates a running total through each day.
-- The result is ordered by day in ascending order.
SELECT
    json_extract(data, '$.day') AS day,
    SUM(json_extract(data, '$.cents')) AS dailyCents,
    SUM(SUM(json_extract(data, '$.cents'))) OVER (ORDER BY json_extract(data, '$.day')) AS cumulativeCents
FROM records
GROUP BY json_extract(data, '$.day')
ORDER BY day;