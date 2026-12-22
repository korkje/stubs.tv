-- The Stats page: watch time by genre and by the decade it was released in,
-- and the titles behind any square of that.
--
-- One view feeds both functions, so a square and the list it opens into can
-- never disagree. A row per watched title with a release date and a runtime
-- (like release_timeline, and for the same reasons), carrying the show for an
-- episode, since that is what the genres belong to and what the list names.
create view public.watched_releases with (security_invoker = true) as
select
  w.user_id,
  'series'::text as kind,
  s.id as title_id,
  s.name,
  s.poster_url,
  s.genres,
  (extract(year from e.aired)::int / 10) * 10 as decade,
  e.runtime_min
from public.watches w
join public.episodes e on e.id = w.entity_id
join public.series s on s.id = e.series_id
where w.entity_type = 'episode' and e.aired is not null and e.runtime_min > 0
union all
select
  w.user_id,
  'movie',
  m.id,
  m.name,
  m.poster_url,
  m.genres,
  (extract(year from m.released)::int / 10) * 10,
  m.runtime_min
from public.watches w
join public.movies m on m.id = w.entity_id
where w.entity_type = 'movie' and m.released is not null and m.runtime_min > 0;

-- Supabase's default privileges hand new views to every role.
revoke all on public.watched_releases from public, anon, authenticated;
grant select on public.watched_releases to authenticated;

-- A title counts in full under each of its genres, so the rows add up to more
-- than the total watch time. One without genres is under '', not dropped.
create function public.release_eras()
returns table (genre text, decade int, minutes bigint)
language sql
stable
set search_path = ''
as $$
  select g.genre, r.decade, sum(r.runtime_min)
  from public.watched_releases r
  cross join lateral unnest(
    case when cardinality(r.genres) > 0 then r.genres else array[''] end
  ) as g(genre)
  where r.user_id = (select auth.uid())
  group by 1, 2
  order by 1, 2;
$$;

-- The titles behind a square, or behind a whole row or column when the other
-- one is null. `episodes` is null for movies.
create function public.release_era_titles(
  p_genre text default null,
  p_decade int default null
)
returns table (
  kind text,
  title_id bigint,
  name text,
  poster_url text,
  episodes bigint,
  minutes bigint
)
language sql
stable
set search_path = ''
as $$
  select
    r.kind, r.title_id, r.name, r.poster_url,
    case when r.kind = 'series' then count(*) end,
    sum(r.runtime_min)
  from public.watched_releases r
  where r.user_id = (select auth.uid())
    and (p_decade is null or r.decade = p_decade)
    and (
      p_genre is null
      or p_genre = any (r.genres)
      or (p_genre = '' and cardinality(r.genres) = 0)
    )
  group by r.kind, r.title_id, r.name, r.poster_url
  order by 6 desc, r.name, r.title_id;
$$;

revoke execute on function public.release_eras from public, anon, authenticated;
revoke execute on function public.release_era_titles from public, anon, authenticated;
grant execute on function public.release_eras to authenticated;
grant execute on function public.release_era_titles to authenticated;
