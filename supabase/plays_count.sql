-- Plays counts that finish inside the SQL editor's time limit (the plain count over all of analytics_events times out).

-- 1) All time, estimated: reads a 1% sample of the table's pages, then scales up (about ±2% on big counts)
select event, (count(*) * 100)::bigint as est_total
from public.analytics_events tablesample system (1)
where event in ('build_complete', 'simulate', 'spin')
group by event
order by est_total desc;

-- 2) Exact, last 30 days (run on its own if you want it)
-- select event, count(*) as total
-- from public.analytics_events
-- where created_at > now() - interval '30 days'
--   and event in ('build_complete', 'simulate', 'spin')
-- group by event
-- order by total desc;
