WITH daily_totals AS (
  SELECT
    json_extract(data, '$.day') AS day,
    SUM(json_extract(data, '$.cents')) AS dailyCents
  FROM records
  GROUP BY day
)
SELECT
  day,
  dailyCents,
  SUM(dailyCents) OVER (ORDER BY day) AS cumulativeCents
FROM daily_totals
ORDER BY day;