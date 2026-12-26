-- Use the same Taiwan reporting interval as workplace-report.sql (UTC bounds).
-- Exclude unavailable from attempts to send. Queued is pending, never confirmed receipt.
-- The four remaining statuses are mutually exclusive at the time of submission.
SELECT blob2 AS page, blob3 AS send_result,
       SUM(double1 * _sample_interval) AS estimated_events
FROM drcyc_site_events
WHERE timestamp >= toDateTime('2026-11-30 16:00:00')
  AND timestamp < toDateTime('2026-12-31 16:00:00')
  AND blob1 = 'inquiry_result' AND blob4 = 'server'
  AND blob2 IN ('workplace', 'wh_estimate')
  AND blob3 IN ('delivered', 'queued', 'rejected', 'unknown', 'unavailable')
GROUP BY page, send_result
ORDER BY page, send_result
LIMIT 10
