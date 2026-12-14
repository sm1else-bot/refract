WITH daily_totals AS (
  /*
   * Common Table Expression (CTE) to calculate daily totals
   * Extracts the day and cents from the JSON data
   * Groups the records by day and sums the cents for each day
   */
  SELECT
    json_extract(data, '$.day') AS day,
    SUM(json_extract(data, '$.cents')) AS dailyCents
  FROM records
  GROUP BY day
)
SELECT
  /*
   * Main query to select day, daily total cents, and cumulative total cents
   * Uses the daily_totals CTE to get the daily totals
   * Calculates the cumulative total using a window function
   * Orders the results by day in ascending order
   */
  day,
  dailyCents,
  SUM(dailyCents) OVER (ORDER BY day) AS cumulativeCents
FROM daily_totals
ORDER BY day;