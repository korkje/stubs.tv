-- What the user's own AI agent says the open lines are
-- (docs/plans/import-inbox.md). Its answers are looked up by the worker like
-- any other line, and then wait for the user to agree.

alter table public.import_rows
  -- What the agent said, while it is being looked up: title, type, season,
  -- episode, episodeTitle and year. The row keeps what the file said.
  add column answer jsonb;

alter table public.import_jobs
  -- How many times it was sent answers. Each costs lookups (ADR-0028).
  add column answer_rounds smallint not null default 0;

-- Sends waiting rows to the worker again, with an answer each. An element: id,
-- group and answer. Returns how many it took, or null when it can't now.
create function public.import_take_answers(
  p_user_id uuid,
  p_job_id bigint,
  p_rows jsonb,
  p_max_rounds int
)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_groups int;
  v_taken int;
begin
  perform 1 from public.import_jobs
  where id = p_job_id
    and user_id = p_user_id
    and kind = 'inbox'
    and status = 'review'
    and answer_rounds < p_max_rounds
  for update;
  if not found then
    return null;
  end if;

  select coalesce(max(group_no), 0) + 1 into v_groups
  from public.import_rows where job_id = p_job_id;

  update public.import_rows r
  set
    answer = a.answer,
    group_no = v_groups + a."group",
    status = 'pending',
    attempts = 0
  from jsonb_to_recordset(p_rows) as a (id bigint, "group" int, answer jsonb)
  where r.id = a.id
    and r.job_id = p_job_id
    and r.status = 'waiting'
    and r.match in ('check', 'not-found');
  get diagnostics v_taken = row_count;

  if v_taken > 0 then
    -- Refused by the one-open-import index while another is being matched.
    update public.import_jobs
    set status = 'queued', answer_rounds = answer_rounds + 1
    where id = p_job_id;
  end if;
  return v_taken;
end;
$$;

revoke execute on function public.import_take_answers
  from public, anon, authenticated;
grant execute on function public.import_take_answers to service_role;

-- --- The worker, which now meets rows with an answer ------------------------

create or replace function public.import_next_groups(
  p_job_id bigint,
  p_after int,
  p_limit int
)
returns table (group_no int, rows jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select
    r.group_no,
    jsonb_agg(jsonb_build_object(
      'id', r.id,
      'title', case when r.answer is null
        then to_jsonb(r.title) else r.answer -> 'title' end,
      'type', case when r.answer is null
        then to_jsonb(r.type) else r.answer -> 'type' end,
      'season', case when r.answer is null
        then to_jsonb(r.season) else r.answer -> 'season' end,
      'episode', case when r.answer is null
        then to_jsonb(r.episode) else r.answer -> 'episode' end,
      'episodeTitle', case when r.answer is null
        then to_jsonb(r.episode_title) else r.answer -> 'episodeTitle' end,
      'year', case when r.answer is null
        then to_jsonb(r.year) else r.answer -> 'year' end,
      'watchedOn', r.watched_on
    ) order by r.position)
  from public.import_rows r
  where r.job_id = p_job_id
    and r.status = 'pending'
    and r.group_no > p_after
  group by r.group_no
  order by r.group_no
  limit p_limit;
$$;

-- An answer that leads nowhere changes nothing: the row waits as it did.
create or replace function public.import_set_matches(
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
  ),
  looked as (
    select
      f.*,
      r.answer is not null as answered,
      r.answer is not null
        and (f.entity_id is null or f.match not in ('sure', 'check')) as missed
    from found f
    join public.import_rows r on r.id = f.id and r.job_id = p_job_id
  )
  update public.import_rows r
  set
    match = case
      when f.missed then r.match
      -- The agent said what it is, so the user still has to agree.
      when f.answered then 'check'
      when f.match in ('sure', 'check') and f.entity_id is null then 'not-found'
      else f.match
    end,
    why = case
      when f.missed then r.why
      when f.answered and f.match = 'sure' then 'agent'
      else f.why
    end,
    series_id = case
      when f.missed and r.entity_id is not null then r.series_id
      when f.missed then coalesce(f.series_id, r.series_id)
      else f.series_id
    end,
    entity_type = case when f.missed then r.entity_type else f.entity_type end,
    entity_id = case when f.missed then r.entity_id else f.entity_id end,
    candidates = case when f.missed then r.candidates else f.candidates end,
    answer = null,
    status = case
      when f.missed then 'waiting'
      when f.match = 'trailer' then 'dropped'
      when exists (
        select 1 from public.watches w
        where w.user_id = r.user_id
          and w.entity_type = f.entity_type
          and w.entity_id = f.entity_id
      ) then 'seen'
      else 'waiting'
    end
  from looked f
  where r.id = f.id and r.job_id = p_job_id and r.status = p_from;
$$;

-- Also when the lookup itself keeps failing.
create or replace function public.import_fail_group(
  p_job_id bigint,
  p_group_no int,
  p_max int
)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.import_rows r
  set
    attempts = r.attempts + 1,
    status = case when r.attempts + 1 >= p_max then 'waiting' else r.status end,
    match = case
      when r.attempts + 1 >= p_max then coalesce(r.match, 'not-found')
      else r.match
    end,
    answer = case when r.attempts + 1 >= p_max then null else r.answer end
  where r.job_id = p_job_id
    and r.group_no = p_group_no
    and r.status = 'pending';
$$;

-- --- The inbox: what the agent said is a question of its own ----------------

create or replace view public.import_waiting with (security_invoker = true) as
select
  r.id, r.job_id, r.user_id, r.position, r.group_no,
  r.title, r.type, r.season, r.episode, r.episode_title, r.year, r.watched_on,
  r.match, r.why, r.entity_type, r.entity_id, r.series_id, r.candidates,
  case
    when r.why = 'agent' and r.entity_type = 'movie' then 'agent-film-' || r.id
    when r.why = 'agent' then 'agent-' || r.series_id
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
      case when max(w.entity_type) = 'movie' and w.bundle <> 'films'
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
