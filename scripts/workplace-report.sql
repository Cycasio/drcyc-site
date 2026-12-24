-- One row per entry point and referrer class. Set the two UTC boundaries
-- to the previous calendar month in Taiwan. This example is December 2026.
-- Direct/unknown and internal do not prove the original acquisition channel.
SELECT blob2 AS page, blob3 AS action_code, blob4 AS source_group,
       SUM(double1 * _sample_interval) AS estimated_clicks
FROM drcyc_site_events
WHERE timestamp >= toDateTime('2026-11-30 16:00:00')
  AND timestamp < toDateTime('2026-12-31 16:00:00')
  AND blob3 IN ('workplace_estimator', 'workplace_checklist', 'workplace_contact',
                'workplace_email', 'workplace_social')
GROUP BY page, action_code, source_group
ORDER BY estimated_clicks DESC
LIMIT 2000
