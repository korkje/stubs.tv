-- Imports from anywhere (docs/plans/import-inbox.md, work item 2).
--
-- An import is a list of titles and dates. A worker matches each row to an
-- episode or a film, and the rows then wait for their owner to accept them.
-- Everything an import adds remembers it, so it can be undone exactly.

-- --- Jobs -------------------------------------------------------------------

alter table public.import_jobs
  -- Which worker and page a job belongs to. TV Time's keep their own.
  add column kind text not null default 'tvtime'
    check (kind in ('tvtime', 'inbox')),
  -- Asked for per import: add what we are sure of without waiting.
  add column add_sure boolean not null default false,
  drop constraint import_jobs_status_check,
  -- review: matched, and something waits for an answer. Outside the
  -- one-open-import index, so a waiting inbox doesn't block another import.
  -- undone: what it added is removed again.
  add constraint import_jobs_status_check
    check (status in
      ('preparing', 'queued', 'running', 'review', 'done', 'undone', 'failed'));

-- --- Rows -------------------------------------------------------------------

create table public.import_rows (
  id bigint generated always as identity primary key,
  job_id bigint not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  -- Rows matched together: one show's, or a run that has lost its name.
  group_no int not null,
  -- Oldest first within the import.
  position int not null,

  -- As sent. Deleted 30 days after the import is finished (import_sweep).
  title text,
  type text check (type in ('movie', 'episode')),
  season int,
  episode int,
  episode_title text,
  year int,
  watched_on date,
  -- What recognises the row when it is sent again, dropped ones included. A
  -- hash with the user's id in it, so it says nothing by itself.
  fingerprint text not null,

  -- What we made of it.
  match text check (match in ('sure', 'check', 'not-found', 'nameless', 'trailer')),
  -- What the match rests on (Why in @stubs/title-match).
  why text,
  -- Like watches: an episode or a film, by internal id.
  entity_type public.entity_type check (entity_type in ('episode', 'movie')),
  entity_id bigint,
  -- The show, also when only the episode is unknown.
  series_id bigint references public.series (id) on delete set null,
  -- Films to choose between, best first.
  candidates bigint[],
  -- Failed tries at matching the group.
  attempts smallint not null default 0,

  -- pending: not matched yet. waiting: for an answer. seen: already in the
  -- library when we got to it. dropped: left out.
  status text not null default 'pending'
    check (status in ('pending', 'waiting', 'added', 'seen', 'dropped')),

  foreign key (job_id, user_id)
    references public.import_jobs (id, user_id) on delete cascade,
  unique (user_id, fingerprint)
);

create index import_rows_job_idx on public.import_rows (job_id, status, position);
create index import_rows_pending_idx on public.import_rows (job_id, group_no)
  where status = 'pending';

-- Read by the owner, written by the server only (ADR-0022).
alter table public.import_rows enable row level security;
create policy "Users read their own rows" on public.import_rows for select
  using ((select auth.uid()) = user_id);
revoke all on public.import_rows from anon, authenticated;
grant select on public.import_rows to authenticated;
grant select, insert, update, delete on public.import_rows to service_role;
revoke all on sequence public.import_rows_id_seq from anon, authenticated;
grant usage, select on sequence public.import_rows_id_seq to service_role;

-- --- What an import added ---------------------------------------------------

-- With the user in the reference, a row can only name its owner's import.
-- Ratings are here for TV Time, whose exports carry them.
alter table public.watches
  add column import_job_id bigint,
  add foreign key (import_job_id, user_id)
    references public.import_jobs (id, user_id)
    on delete set null (import_job_id);
alter table public.follows
  add column import_job_id bigint,
  add foreign key (import_job_id, user_id)
    references public.import_jobs (id, user_id)
    on delete set null (import_job_id);
alter table public.ratings
  add column import_job_id bigint,
  add foreign key (import_job_id, user_id)
    references public.import_jobs (id, user_id)
    on delete set null (import_job_id);

create index watches_import_idx on public.watches (import_job_id)
  where import_job_id is not null;
create index follows_import_idx on public.follows (import_job_id)
  where import_job_id is not null;
create index ratings_import_idx on public.ratings (import_job_id)
  where import_job_id is not null;

-- --- The worker -------------------------------------------------------------

-- The next groups to match, as one value each: a show can have more rows than
-- the API returns at a time.
create function public.import_next_groups(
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
      'title', r.title,
      'type', r.type,
      'season', r.season,
      'episode', r.episode,
      'episodeTitle', r.episode_title,
      'year', r.year,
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

-- Ends a job's review once nothing waits.
create function public.import_settle(p_job_id bigint)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.import_jobs j
  set status = 'done', finished_at = now()
  where j.id = p_job_id
    and j.status = 'review'
    and not exists (
      select 1 from public.import_rows r
      where r.job_id = j.id and r.status in ('pending', 'waiting')
    );
$$;

-- Adds waiting rows to the library: the ones given, or every sure one. A
-- title seen twice gets the first date. What is already there keeps its own.
create function public.import_add_rows(
  p_user_id uuid,
  p_job_id bigint,
  p_row_ids bigint[] default null
)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_added int;
begin
  -- The lock makes this and an undo take turns.
  perform 1 from public.import_jobs
  where id = p_job_id
    and user_id = p_user_id
    and kind = 'inbox'
    and status in ('running', 'review')
  for update;
  if not found then
    return 0;
  end if;

  with picked as materialized (
    select r.id, r.entity_type, r.entity_id, r.watched_on, r.position
    from public.import_rows r
    where r.job_id = p_job_id
      and r.status = 'waiting'
      and r.entity_id is not null
      and case when p_row_ids is null
        then r.match = 'sure'
        else r.id = any (p_row_ids)
      end
  ),
  added as (
    insert into public.watches
      (user_id, entity_type, entity_id, watched_at, import_job_id)
    select distinct on (p.entity_type, p.entity_id)
      p_user_id,
      p.entity_type,
      p.entity_id,
      -- Only the day is known. Noon UTC is that day nearly everywhere.
      (p.watched_on + time '12:00') at time zone 'UTC',
      p_job_id
    from picked p
    order by p.entity_type, p.entity_id, p.watched_on nulls last, p.position
    on conflict (user_id, entity_type, entity_id) do nothing
    returning entity_type, entity_id
  ),
  answered as (
    update public.import_rows r
    set status = case
      when exists (
        select 1 from added a
        where a.entity_type = p.entity_type and a.entity_id = p.entity_id
      ) then 'added' else 'seen'
    end
    from picked p
    where r.id = p.id
  )
  select count(*) into v_added from added;

  perform public.import_settle(p_job_id);
  return v_added;
end;
$$;

-- Leaves waiting rows out: the ones given, or all that is left.
create function public.import_drop_rows(
  p_user_id uuid,
  p_job_id bigint,
  p_row_ids bigint[] default null
)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dropped int;
begin
  perform 1 from public.import_jobs
  where id = p_job_id
    and user_id = p_user_id
    and kind = 'inbox'
    and status in ('running', 'review')
  for update;
  if not found then
    return 0;
  end if;

  update public.import_rows r
  set status = 'dropped'
  where r.job_id = p_job_id
    and r.status = 'waiting'
    and (p_row_ids is null or r.id = any (p_row_ids));
  get diagnostics v_dropped = row_count;

  perform public.import_settle(p_job_id);
  return v_dropped;
end;
$$;

-- Stores what the worker made of a group. Each element: id, match, why,
-- and seriesId with season and number, or movieId with candidates.
create function public.import_save_matches(p_job_id bigint, p_rows jsonb)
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
  where r.id = f.id and r.job_id = p_job_id and r.status = 'pending';

  if v_job.add_sure then
    perform public.import_add_rows(v_job.user_id, p_job_id);
  end if;
end;
$$;

-- A group that couldn't be matched. After p_max tries it is left as not
-- found, so that it can't hold the import open.
create function public.import_fail_group(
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
    match = case when r.attempts + 1 >= p_max then 'not-found' end
  where r.job_id = p_job_id
    and r.group_no = p_group_no
    and r.status = 'pending';
$$;

-- Ends the matching once every row has been looked at. True if it did.
create function public.import_end_matching(p_job_id bigint)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.import_jobs j
  set status = 'review'
  where j.id = p_job_id
    and j.kind = 'inbox'
    and j.status = 'running'
    and not exists (
      select 1 from public.import_rows r
      where r.job_id = j.id and r.status = 'pending'
    );
  if not found then
    return false;
  end if;
  perform public.import_settle(p_job_id);
  return true;
end;
$$;

-- --- Undo -------------------------------------------------------------------

-- Removes exactly what the import added, and its rows, so that the same file
-- can be sent again. The job stays, with its numbers. False if it can't be
-- undone now: TV Time's has to finish first, since its worker writes watches
-- on its own.
create function public.import_undo(p_user_id uuid, p_job_id bigint)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.import_jobs
  set status = 'undone', finished_at = now()
  where id = p_job_id
    and user_id = p_user_id
    and (
      status = 'done'
      or (kind = 'inbox' and status in ('queued', 'running', 'review'))
    );
  if not found then
    return false;
  end if;

  delete from public.watches
  where import_job_id = p_job_id and user_id = p_user_id;
  delete from public.follows
  where import_job_id = p_job_id and user_id = p_user_id;
  delete from public.ratings
  where import_job_id = p_job_id and user_id = p_user_id;
  delete from public.import_rows where job_id = p_job_id;
  delete from public.import_watch_intents where job_id = p_job_id;
  delete from public.import_movie_intents where job_id = p_job_id;
  return true;
end;
$$;

-- --- Retention (docs/PRIVACY.md) --------------------------------------------

create function public.import_sweep()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Unanswered for 90 days: what is left is deleted and the import closed.
  with old as (
    select id from public.import_jobs
    where kind = 'inbox'
      and status = 'review'
      and created_at < now() - interval '90 days'
    for update
  ),
  gone as (
    delete from public.import_rows r
    using old
    where r.job_id = old.id and r.status = 'waiting'
    returning r.job_id
  )
  update public.import_jobs j
  set
    status = 'done',
    finished_at = now(),
    counts = j.counts || jsonb_build_object(
      'expired', (select count(*) from gone where gone.job_id = j.id))
  from old
  where j.id = old.id;

  -- Finished for 30 days: only the fingerprint and the match are kept.
  update public.import_rows r
  set title = null, type = null, season = null, episode = null,
      episode_title = null, year = null, watched_on = null
  from public.import_jobs j
  where j.id = r.job_id
    and j.kind = 'inbox'
    and j.status = 'done'
    and j.finished_at < now() - interval '30 days'
    and r.title is not null;
end;
$$;

create index import_rows_titled_idx on public.import_rows (job_id)
  where title is not null;

-- Server only: every one of these trusts the user id it is given.
revoke execute on function
  public.import_next_groups,
  public.import_settle,
  public.import_add_rows,
  public.import_drop_rows,
  public.import_save_matches,
  public.import_fail_group,
  public.import_end_matching,
  public.import_undo,
  public.import_sweep
from public, anon, authenticated;
grant execute on function
  public.import_next_groups,
  public.import_settle,
  public.import_add_rows,
  public.import_drop_rows,
  public.import_save_matches,
  public.import_fail_group,
  public.import_end_matching,
  public.import_undo,
  public.import_sweep
to service_role;

-- --- TV Time: its watches remember their import too -------------------------

create or replace function public.import_materialise_series(
  p_job_id bigint,
  p_series_id bigint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_matched int;
  v_unmatched int;
begin
  insert into public.watches
    (user_id, entity_type, entity_id, watched_at, import_job_id)
  select i.user_id, 'episode'::public.entity_type, e.id, i.watched_at, p_job_id
  from public.import_watch_intents i
  join public.episodes e
    on e.series_id = i.series_id
   and e.season_number = i.season_number
   and e.number = i.episode_number
  where i.job_id = p_job_id
    and i.series_id = p_series_id
    and i.status = 'pending'
  on conflict (user_id, entity_type, entity_id) do nothing;

  with done as (
    update public.import_watch_intents i
    set status = 'matched'
    from public.episodes e
    where e.series_id = i.series_id
      and e.season_number = i.season_number
      and e.number = i.episode_number
      and i.job_id = p_job_id
      and i.series_id = p_series_id
      and i.status = 'pending'
    returning i.id
  )
  select count(*) into v_matched from done;

  with missing as (
    update public.import_watch_intents i
    set status = 'unmatched'
    where i.job_id = p_job_id
      and i.series_id = p_series_id
      and i.status = 'pending'
    returning i.id
  )
  select count(*) into v_unmatched from missing;

  return jsonb_build_object('matched', v_matched, 'unmatched', v_unmatched);
end;
$$;

-- --- Export (ADR-0017): the rows as they were sent, while we hold them -------

create or replace function public.export_user_data()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'profile', (
      select jsonb_build_object(
        'display_name', p.display_name,
        'plan', p.plan,
        'trial_ends_at', p.trial_ends_at,
        'is_admin', p.is_admin,
        'timezone', p.timezone,
        'specials', p.specials,
        'bulk_mark_specials', p.bulk_mark_specials,
        'synopsis_mode', p.synopsis_mode,
        'created_at', p.created_at
      )
      from public.profiles p
      where p.user_id = (select auth.uid())
    ),
    'billing', (
      select jsonb_build_object(
        'polar_customer_id', b.polar_customer_id,
        'lifetime', b.lifetime,
        'subscription_status', b.subscription_status,
        'current_period_end', b.current_period_end,
        'updated_at', b.updated_at
      )
      from public.billing b
      where b.user_id = (select auth.uid())
    ),
    'follows', coalesce((
      select jsonb_agg(row order by row->>'followed_at')
      from (
        select jsonb_build_object(
          'type', f.entity_type,
          'name', coalesce(s.name, pe.name),
          'followed_at', f.created_at
        ) as row
        from public.follows f
        left join public.series s
          on f.entity_type = 'series' and s.id = f.entity_id
        left join public.people pe
          on f.entity_type = 'person' and pe.id = f.entity_id
        where f.user_id = (select auth.uid())
      ) rows
    ), '[]'::jsonb),
    'watches', coalesce((
      select jsonb_agg(row order by row->>'added_at')
      from (
        select case w.entity_type
          when 'episode' then jsonb_build_object(
            'type', 'episode',
            'series', s.name,
            'season', e.season_number,
            'episode', e.number,
            'title', e.name,
            'aired', e.aired,
            'watched_at', w.watched_at,
            'added_at', w.created_at
          )
          else jsonb_build_object(
            'type', 'movie',
            'title', m.name,
            'released', m.released,
            'watched_at', w.watched_at,
            'added_at', w.created_at
          )
        end as row
        from public.watches w
        left join public.episodes e
          on w.entity_type = 'episode' and e.id = w.entity_id
        left join public.series s on s.id = e.series_id
        left join public.movies m
          on w.entity_type = 'movie' and m.id = w.entity_id
        where w.user_id = (select auth.uid())
      ) rows
    ), '[]'::jsonb),
    'ratings', coalesce((
      select jsonb_agg(row order by row->>'rated_at')
      from (
        select case r.entity_type
          when 'series' then jsonb_build_object(
            'type', 'series',
            'series', s.name,
            'score', r.score,
            'rated_at', r.created_at,
            'updated_at', r.updated_at
          )
          when 'season' then jsonb_build_object(
            'type', 'season',
            'series', ss.name,
            'season', se.number,
            'score', r.score,
            'rated_at', r.created_at,
            'updated_at', r.updated_at
          )
          when 'episode' then jsonb_build_object(
            'type', 'episode',
            'series', es.name,
            'season', e.season_number,
            'episode', e.number,
            'title', e.name,
            'score', r.score,
            'rated_at', r.created_at,
            'updated_at', r.updated_at
          )
          else jsonb_build_object(
            'type', 'movie',
            'title', m.name,
            'score', r.score,
            'rated_at', r.created_at,
            'updated_at', r.updated_at
          )
        end as row
        from public.ratings r
        left join public.series s
          on r.entity_type = 'series' and s.id = r.entity_id
        left join public.seasons se
          on r.entity_type = 'season' and se.id = r.entity_id
        left join public.series ss on ss.id = se.series_id
        left join public.episodes e
          on r.entity_type = 'episode' and e.id = r.entity_id
        left join public.series es on es.id = e.series_id
        left join public.movies m
          on r.entity_type = 'movie' and m.id = r.entity_id
        where r.user_id = (select auth.uid())
      ) rows
    ), '[]'::jsonb),
    -- Import jobs are durable user data (intents outlive the job for
    -- reconciliation and a future rewatch backfill). Matched intents are
    -- already represented by the exported watches, so each job carries only
    -- what exists nowhere else: the summary counters, leftovers that never
    -- became watches, and rewatch counts. The raw `reported`/`report` jsonb
    -- stays out — it is keyed by provider IDs, which are confined to the
    -- ingestion layer (ADR-0004); `counts` carries the same story in plain
    -- numbers.
    'imports', coalesce((
      select jsonb_agg(row order by row->>'created_at')
      from (
        select jsonb_build_object(
          'source', j.source,
          'status', j.status,
          'counts', j.counts,
          'created_at', j.created_at,
          'finished_at', j.finished_at,
          'unmatched_episodes', coalesce((
            select jsonb_agg(jsonb_build_object(
              'series', s.name,
              'season', i.season_number,
              'episode', i.episode_number,
              'watched_at', i.watched_at
            ) order by s.name, i.season_number, i.episode_number)
            from public.import_watch_intents i
            join public.series s on s.id = i.series_id
            where i.job_id = j.id and i.status <> 'matched'
          ), '[]'::jsonb),
          'unmatched_movies', coalesce((
            select jsonb_agg(jsonb_build_object(
              'title', mi.name,
              'year', mi.year,
              'watched_at', mi.watched_at,
              'status', mi.status
            ) order by mi.name)
            from public.import_movie_intents mi
            where mi.job_id = j.id and mi.status <> 'matched'
          ), '[]'::jsonb),
          'rewatches', coalesce((
            select jsonb_agg(jsonb_build_object(
              'series', s.name,
              'season', i.season_number,
              'episode', i.episode_number,
              'times_beyond_first', i.rewatch_count
            ) order by s.name, i.season_number, i.episode_number)
            from public.import_watch_intents i
            join public.series s on s.id = i.series_id
            where i.job_id = j.id and i.rewatch_count > 0
          ), '[]'::jsonb),
          'rows', coalesce((
            select jsonb_agg(jsonb_build_object(
              'title', r.title,
              'type', r.type,
              'season', r.season,
              'episode', r.episode,
              'episode_title', r.episode_title,
              'year', r.year,
              'watched_on', r.watched_on,
              'status', r.status
            ) order by r.position)
            from public.import_rows r
            where r.job_id = j.id and r.title is not null
          ), '[]'::jsonb)
        ) as row
        from public.import_jobs j
        where j.user_id = (select auth.uid())
      ) rows
    ), '[]'::jsonb)
  );
$$;
