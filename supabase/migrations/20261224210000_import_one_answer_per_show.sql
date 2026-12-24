-- A show is one question, also when only some of its rows could be placed
-- (docs/plans/import-inbox.md). Rows of a known show used to wait in two
-- places: guesses by the show, and the rest by the name in the file.

create or replace view public.import_waiting with (security_invoker = true) as
select
  r.id, r.job_id, r.user_id, r.position, r.group_no,
  r.title, r.type, r.season, r.episode, r.episode_title, r.year, r.watched_on,
  r.match, r.why, r.entity_type, r.entity_id, r.series_id, r.candidates,
  case
    when r.match = 'sure' and r.entity_type = 'movie' then 'films'
    when r.match = 'sure' then 'sure-' || r.series_id
    when r.match = 'check' and r.entity_type = 'movie' then 'film-' || r.id
    when r.match = 'nameless' then 'run-' || r.group_no
    when r.series_id is not null then 'show-' || r.series_id
    else 'unknown-' || r.group_no
  end as bundle
from public.import_rows r
where r.status = 'waiting';

-- An import's inbox as one value: a big one has more rows than the API
-- returns at a time. Runs under the caller's RLS.
create or replace function public.import_inbox(p_job_id bigint)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with bundles as (
    select
      w.bundle,
      -- A show's guesses and its unplaced rows are one question.
      case when bool_or(w.match = 'check') then 'check' else min(w.match) end
        as match,
      min(w.position) as position,
      count(*) as lines,
      jsonb_agg(w.id order by w.position) as ids,
      count(distinct w.entity_id) as titles,
      count(*) filter (where w.entity_id is null) as unplaced,
      min(w.watched_on) as first,
      max(w.watched_on) as last,
      max(w.series_id) as series_id,
      (array_agg(w.title order by w.position))[1] as title,
      array_agg(distinct e.season_number)
        filter (where e.id is not null) as seasons,
      array_agg(distinct w.why) filter (where w.why is not null) as whys,
      case when w.bundle like 'film-%'
        then (array_agg(coalesce(w.candidates, array[w.entity_id])::text))[1]::bigint[]
      end as films,
      -- For the length of its seasons, which says what a run may be.
      case when w.bundle like 'run-%' then jsonb_agg(
        jsonb_build_object('title', w.title, 'episode', w.episode,
          'watchedOn', w.watched_on)
        order by w.position)
      end as run
    from public.import_waiting w
    left join public.episodes e
      on w.entity_type = 'episode' and e.id = w.entity_id
    where w.job_id = p_job_id
    group by w.bundle
  )
  select jsonb_build_object(
    'tally', coalesce((
      select jsonb_object_agg(t.status, t.n)
      from (
        select r.status, count(*) as n
        from public.import_rows r
        where r.job_id = p_job_id
        group by r.status
      ) t
    ), '{}'::jsonb),
    'added', (
      select count(*) from public.watches w where w.import_job_id = p_job_id
    ),
    'bundles', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.bundle,
        'match', b.match,
        'lines', b.lines,
        'ids', b.ids,
        'titles', b.titles,
        'unplaced', b.unplaced,
        'first', b.first,
        'last', b.last,
        'title', b.title,
        'series', case when s.id is not null then jsonb_build_object(
          'id', s.id, 'name', s.name, 'posterUrl', s.poster_url) end,
        'seasons', coalesce(to_jsonb(b.seasons), '[]'::jsonb),
        'whys', coalesce(to_jsonb(b.whys), '[]'::jsonb),
        'films', (
          select jsonb_agg(jsonb_build_object(
            'id', m.id,
            'name', m.name,
            'year', extract(year from m.released)::int,
            'posterUrl', m.poster_url
          ) order by f.at)
          from unnest(b.films) with ordinality as f (id, at)
          join public.movies m on m.id = f.id
        ),
        'run', b.run
      ) order by b.lines desc, b.position)
      from bundles b
      left join public.series s on s.id = b.series_id
    ), '[]'::jsonb),
    -- Shows it added to that are still running and not followed yet.
    'follow', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'name', s.name, 'posterUrl', s.poster_url, 'last', f.last
      ) order by f.last desc nulls last, s.name)
      from (
        select e.series_id, max(r.watched_on) as last
        from public.import_rows r
        join public.import_jobs j on j.id = r.job_id and not j.follow_asked
        join public.episodes e on e.id = r.entity_id
        where r.job_id = p_job_id
          and r.status in ('added', 'seen')
          and r.entity_type = 'episode'
        group by e.series_id
      ) f
      join public.series s on s.id = f.series_id
      where s.status in ('Continuing', 'Upcoming')
        and not exists (
          select 1 from public.follows x
          where x.user_id = (select auth.uid())
            and x.entity_type = 'series'
            and x.entity_id = s.id
        )
    ), '[]'::jsonb)
  );
$$;
