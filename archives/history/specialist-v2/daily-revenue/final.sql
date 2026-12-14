/*
 * Retrieves daily and cumulative revenue from records.
 * Groups transactions by day, sums their cents, and calculates a running total.
 * Returns rows ordered by day in ascending order, including days with zero net revenue.
 *
 * The query uses a Common Table Expression (CTE) named daily_revenue to first group transactions by day
 * and sum their cents. The main query then selects the day, daily revenue, and a running total of
 * the daily revenue up to that day. The results are ordered by day in ascending order.
 *
 * Input: records(data TEXT) table where each row is a JSON object containing day and cents.
 * Output: Rows with day, dailyCents, and cumulativeCents, ordered by day in ascending order.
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