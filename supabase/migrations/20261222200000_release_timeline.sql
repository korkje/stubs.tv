-- The barcode on the library's ticket stub: watch time by when it came OUT,
-- in p_bars equal slices from the user's earliest title to their newest.
--
-- Release dates and not watched_at on purpose. watched_at is when a title was
-- marked, not watched: bulk marks leave it null, and an evening of catching
-- up on old episodes (or a bulk mark inside a TV Time export) lands on one
-- moment. Release dates are right however and whenever something was marked.
--
-- Every slice comes back, empty ones as 0, so the caller draws rows as they
-- are. A library spanning fewer days than p_bars gets one slice per day. No
-- dated title at all returns no rows. Titles without a runtime add nothing,
-- the same as in watch_totals.
create function public.release_timeline(p_bars int default 48)
returns table (from_date date, to_date date, minutes bigint)
language sql
stable
set search_path = ''
as $$
  with seen as (
    select
      coalesce(e.aired, m.released) as released,
      coalesce(e.runtime_min, m.runtime_min) as runtime_min
    from public.watches w
    left join public.episodes e on w.entity_type = 'episode' and e.id = w.entity_id
    left join public.movies m on w.entity_type = 'movie' and m.id = w.entity_id
    where w.user_id = (select auth.uid())
  ),
  dated as (
    select s.released, s.runtime_min
    from seen s
    where s.released is not null and s.runtime_min > 0
  ),
  span as (
    select first, days, least(greatest(p_bars, 1), 200, days) as bars
    from (
      select min(d.released) as first, max(d.released) - min(d.released) + 1 as days
      from dated d
    ) s
    where days is not null
  ),
  totals as (
    -- Integer division: whole days since the first, scaled to 0 .. bars - 1.
    select
      ((d.released - s.first)::bigint * s.bars / s.days)::int as bar,
      sum(d.runtime_min) as minutes
    from dated d
    cross join span s
    group by 1
  )
  select
    -- The first day whose division above lands in this bar, and the last.
    s.first + ((b.bar::bigint * s.days + s.bars - 1) / s.bars)::int,
    s.first + (((b.bar + 1)::bigint * s.days + s.bars - 1) / s.bars)::int - 1,
    coalesce(t.minutes, 0)
  from span s
  cross join lateral generate_series(0, s.bars - 1) as b(bar)
  left join totals t on t.bar = b.bar
  order by b.bar;
$$;

-- Signed-in users only (AGENTS.md: revoke from all three, then grant back).
revoke execute on function public.release_timeline from public, anon, authenticated;
grant execute on function public.release_timeline to authenticated;
