SELECT json_extract(data, '$.day') AS day,
       json_extract(data, '$.cents') AS revenue,
       SUM(json_extract(data, '$.cents')) OVER () AS cumulative
FROM records
ORDER BY day;
