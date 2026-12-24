-- What the import pages read and write (docs/plans/import-inbox.md, item 3).

-- The user is asked once, per import, which of its shows to follow.
alter table public.import_jobs
  add column follow_asked boolean not null default false;

-- What waits for an answer, and which question it belongs to. One answer
-- covers a whole show; films, runs without a name and names we don't know
-- are each their own.
create view public.import_waiting with (security_invoker = true) as
select
  r.id, r.job_id, r.user_id, r.position, r.group_no,
  r.title, r.type, r.season, r.episode, r.episode_title, r.year, r.watched_on,
  r.match, r.why, r.entity_type, r.entity_id, r.series_id, r.candidates,
  case
    when r.match = 'sure' and r.entity_type = 'movie' then 'films'
    when r.match = 'sure' then 'sure-' || r.series_id
    when r.match = 'check' and r.entity_type = 'movie' then 'film-' || r.id
    when r.match = 'check' then 'check-' || r.series_id
    when r.match = 'nameless' then 'run-' || r.group_no
    else 'unknown-' || r.group_no
  end as bundle
from public.import_rows r
where r.status = 'waiting';

revoke all on public.import_waiting from anon, authenticated;
grant select on public.import_waiting to authenticated, service_role;

-- An import's inbox as one value: a big one has more rows than the API
-- returns at a time. Runs under the caller's RLS.
create function public.import_inbox(p_job_id bigint)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with bundles as (
    select
      w.bundle,
      w.match,
      min(w.position) as position,
      count(*) as lines,
      jsonb_agg(w.id order by w.position) as ids,
      count(distinct w.entity_id) as titles,
      min(w.watched_on) as first,
      max(w.watched_on) as last,
      max(w.series_id) as series_id,
      (array_agg(w.title order by w.position))[1] as title,
      array_agg(distinct e.season_number)
        filter (where e.id is not null) as seasons,
      array_agg(distinct w.why) filter (where w.why is not null) as whys,
      case when w.match = 'check' and max(w.entity_type) = 'movie'
        then (array_agg(coalesce(w.candidates, array[w.entity_id])::text))[1]::bigint[]
      end as films,
      -- For the length of its seasons, which says what a run may be.
      case when w.match = 'nameless' then jsonb_agg(
        jsonb_build_object('title', w.title, 'episode', w.episode,
          'watchedOn', w.watched_on)
        order by w.position)
      end as run
    from public.import_waiting w
    left join public.episodes e
      on w.entity_type = 'episode' and e.id = w.entity_id
    where w.job_id = p_job_id
    group by w.bundle, w.match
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

-- Every import with what became of it, for the list.
create function public.import_overview()
returns table (
  id bigint,
  kind text,
  source text,
  status text,
  counts jsonb,
  created_at timestamptz,
  added bigint,
  waiting bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    j.id, j.kind, j.source, j.status, j.counts, j.created_at,
    (select count(*) from public.watches w where w.import_job_id = j.id),
    (select count(*) from public.import_rows r
      where r.job_id = j.id and r.status = 'waiting')
  from public.import_jobs j
  where j.status not in ('preparing', 'failed')
  order by j.created_at desc
  limit 100;
$$;

-- --- Answers ----------------------------------------------------------------

-- import_save_matches's own update, now shared with answers: sets what rows
-- in one status matched. Each element as import_save_matches takes them.
create function public.import_set_matches(
  p_job_id bigint,
  p_rows jsonb,
  p_from text
)
returns void
language sql
security definer
set search_path = ''
as $$
  with found as (
    select
      m.id,
      m.match,
      m.why,
      m."seriesId" as series_id,
      coalesce(e.id, m."movieId") as entity_id,
      case
        when e.id is not null then 'episode'::public.entity_type
        when m."movieId" is not null then 'movie'::public.entity_type
      end as entity_type,
      m.candidates
    from jsonb_to_recordset(p_rows) as m (
      id bigint, match text, why text,
      "seriesId" bigint, season int, number int,
      "movieId" bigint, candidates bigint[]
    )
    left join public.episodes e
      on e.series_id = m."seriesId"
     and e.season_number = m.season
     and e.number = m.number
  )
  update public.import_rows r
  set
    match = case
      when f.match in ('sure', 'check') and f.entity_id is null then 'not-found'
      else f.match
    end,
    why = f.why,
    series_id = f.series_id,
    entity_type = f.entity_type,
    entity_id = f.entity_id,
    candidates = f.candidates,
    status = case
      when f.match = 'trailer' then 'dropped'
      when exists (
        select 1 from public.watches w
        where w.user_id = r.user_id
          and w.entity_type = f.entity_type
          and w.entity_id = f.entity_id
      ) then 'seen'
      else 'waiting'
    end
  from found f
  where r.id = f.id and r.job_id = p_job_id and r.status = p_from;
$$;

create or replace function public.import_save_matches(p_job_id bigint, p_rows jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job public.import_jobs;
begin
  select * into v_job from public.import_jobs
  where id = p_job_id and kind = 'inbox' and status = 'running'
  for update;
  if not found then
    return; -- undone meanwhile
  end if;

  perform public.import_set_matches(p_job_id, p_rows, 'pending');
  if v_job.add_sure then
    perform public.import_add_rows(v_job.user_id, p_job_id);
  end if;
end;
$$;

-- The user said what waiting rows are. With p_add they go straight to the
-- library; without, they wait as whatever they now matched.
create function public.import_answer_rows(
  p_user_id uuid,
  p_job_id bigint,
  p_rows jsonb,
  p_add boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.import_jobs
  where id = p_job_id
    and user_id = p_user_id
    and kind = 'inbox'
    and status in ('running', 'review')
  for update;
  if not found then
    return;
  end if;

  perform public.import_set_matches(p_job_id, p_rows, 'waiting');
  if p_add then
    perform public.import_add_rows(p_user_id, p_job_id, array(
      select (x ->> 'id')::bigint from jsonb_array_elements(p_rows) as x
    ));
  else
    perform public.import_settle(p_job_id);
  end if;
end;
$$;

-- Follows the chosen shows of an import, and doesn't ask again. Only shows
-- the import has rows of.
create function public.import_follow(
  p_user_id uuid,
  p_job_id bigint,
  p_series_ids bigint[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.import_jobs
  set follow_asked = true
  where id = p_job_id
    and user_id = p_user_id
    and kind = 'inbox'
    and status in ('running', 'review', 'done');
  if not found then
    return;
  end if;

  insert into public.follows (user_id, entity_type, entity_id, import_job_id)
  select distinct p_user_id, 'series'::public.entity_type, r.series_id, p_job_id
  from public.import_rows r
  where r.job_id = p_job_id
    and r.series_id = any (p_series_ids)
    and r.status in ('added', 'seen')
  on conflict (user_id, entity_type, entity_id) do nothing;
end;
$$;

revoke execute on function
  public.import_inbox,
  public.import_overview,
  public.import_set_matches,
  public.import_answer_rows,
  public.import_follow
from public, anon, authenticated;
grant execute on function public.import_inbox, public.import_overview
  to authenticated;
grant execute on function
  public.import_set_matches,
  public.import_answer_rows,
  public.import_follow
to service_role;
