SELECT json_extract(data, '$.day') AS day,
       json_extract(data, '$.cents') AS dailyCents,
       SUM(json_extract(data, '$.cents')) OVER () AS cumulativeCents
FROM records
ORDER BY day;