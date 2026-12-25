# Plan: import from anywhere, through an inbox

Status: **decided**, 2026-12-24. Work items 1 to 5 are built: the matching,
the queue and its worker, the imports page with the inbox (ADR-0029), files,
and the guide for agents. Next is to see how much it is used. The decisions are
at the end.

## What it is

One way to take in watch history from any service, instead of an importer for
each. Something produces a list of titles and dates: a file from the service,
a spreadsheet, or the user's own AI agent. We match the list against
TheTVDB and put the result in an **inbox**. Nothing counts as seen until the
user accepts it, unless they ask for sure matches to be added right away.
Either way an import can be undone.

Two ways in, one after the other, on the same core:

1. **A file.** Our own small CSV format, Netflix's own file as it is, and a
   guide that tells an agent how to write ours.
2. **An MCP server**, so an agent can send the list itself, and later only
   what is new. Built only if people use the first.

The TV Time import stays as it is. Its episodes carry TheTVDB's ids, so there
is little to match or ask about.

### Not in this plan

- Signing in to, or fetching from, a streaming service ourselves.
- Plex and Jellyfin. They can tell us when something was watched, which needs
  no agent, and is a plan of its own.
- Importers for Trakt, Letterboxd or IMDb. An agent or a spreadsheet can turn
  their exports into our CSV. If many ask for one, it is a small reader on top.

## What a real file showed

A throwaway matcher, run on one Netflix file of 3,311 rows from eleven years,
with a Norwegian profile. Titles were looked up in TheTVDB, nothing was saved.

| Result | Rows | |
|---|---|---|
| Matched to an episode | 2,390 | 72% |
| Matched to one film | 188 | 6% |
| Film with several candidates | 36 | 1% |
| Not found | 349 | 11% |
| No show name, only " : Episode 23" | 347 | 10% |
| Trailer | 1 | |

Of the 2,964 rows that have a name, 87% matched. What it taught:

- **Many titles are translated**, for shows and episodes. TheTVDB has some
  Norwegian episode titles, but often not the Norwegian name of the show. This
  is behind most of what was not found.
- **At least 13 matches were wrong**, found by reading samples, so there may
  be more. Eight came from guessing by order: a season's episodes landed on
  another show with a similar name and the same number of episodes.
- **An air date is a useful check.** Refusing anything watched before it aired
  removed most of the matches to one wrong show.
- **Nameless rows can be recovered with one question.** They come in runs, and
  the length of each season in a run is close to a fingerprint: one run fitted
  a seven-season show exactly.
- **It took about 2,550 calls to TheTVDB**, on the key all accounts share. The
  test was wasteful, but matching has to run in the background and at a
  measured pace.
- **The file does not say how much was watched.** Two minutes looks like a
  whole film. Only the user can tell.

## How it works

### The row

Every way in produces the same row. Only `title` is required.

| Column | |
|---|---|
| `title` | The film or show, or the service's whole line |
| `type` | `movie` or `episode`, if known |
| `season`, `episode` | Numbers, if known |
| `episode_title` | |
| `year` | Release year, which settles most films with the same name |
| `watched_on` | `YYYY-MM-DD`. Empty is fine: seen, date unknown |

`source` ("Netflix") belongs to the import, not the row. Which profiles to take
is settled before anything reaches us: the agent asks, or the user downloads
the right file. We neither ask for nor store a profile's name.

Files are parsed in the browser (ADR-0015), and only these fields are sent.
Netflix's file is the one format we read directly, since it is two columns and
easy to get. Its dates look like 12/15/26, so a file where day and month can't
be told apart gets a question, not a guess. The export of a whole Netflix
account mixes everyone's profiles, so it is refused with a pointer to the
right one.

### Matching

A pure package, `packages/title-match`, given the rows and a way to look
titles up. It answers with one of:

- **Sure.** The show's name is an exact match, and so is the episode's title,
  or its season and number are given. Exactly one candidate, and it had aired
  by then. Films: one exact match, or one with the right year. A name that only
  matches in translation needs episode titles to back it up, since one show's
  name is often another's in translation.
- **Check.** A likely answer that we say is a guess: nearly the same title,
  several films with the name, a film's name in translation, or placed by its
  order in the season.
- **Not found**, kept and shown.

"Sure" must stay strict. A wrong film in someone's history is worse than a
missing one, which is already the rule for TV Time's films.

It runs in the import worker, one show at a time, sharing the clock with other
imports (ADR-0022). TheTVDB is asked for the names even of shows we hold, since
we only store English ones. Names in other languages are fetched while
matching and not stored. Which languages is told by the file's own word for
"season".

### The imports page

`/app/import`, linked from Settings: every import, newest first, TV Time's
included. Each has its source, when it came, how it came (a file or an agent),
and what became of it: added, waiting for an answer, not found. From here one
can:

- open an import, to answer what waits (its inbox, below) or see what it added;
- undo it;
- see when each service was last brought up to date, and start a new import.

It is also where someone who lets an agent add things by itself can see what
it has done.

### The inbox

One import's own page, `/app/import/<id>`. A dot on the user menu shows while
something waits.

- **Sure** first, one line per show ("8 episodes, season 1") that opens into
  its episodes, with one button to add all of them.
- **Check**: our guess beside what the file said. Accept, pick another, or
  drop. One answer covers the whole show or season.
- **No name**: one question per run, "Which show is this?". Pick a show, and
  we say whether its seasons fit.
- **Not found**: search, or leave it. Picking a show lists every line of it
  beside its episodes. Titles in another language often can't be placed, so
  the user picks one and the lines after it follow in order. (At first only
  what we could place was kept, and the same show came back again and again.)
- Titles already seen are counted, not asked about, and keep the date they
  have. The count opens into the list of them.
- Anything can be left out, for what was only tried, or watched by others.

TheTVDB is credited, as wherever its data shows.

**Adding right away.** The user can ask for sure matches to be added without
looking: a tick box when they upload a file, or by telling their agent, which
passes it on. It is off unless asked for, and asked for per import. The rest
always waits in the inbox, so the most an agent can do unseen is add what we
are sure of, and that can be undone.

**Which shows to follow.** The last step asks. Shows still running come first
and are the suggestion, with those watched in the last year ticked. Ended ones
are not listed. An agent can ask the same question and pass on the answer. If
nobody answers, nothing is followed, and the question waits with the import.

**Undo.** Each watch remembers the import that added it. Undo removes exactly
those, and the follows chosen with it, and nothing the user marked themselves.

**Sending the same thing twice is harmless.** A row is recognised by source,
title and date, and is not asked about again, dropped ones included. The same
title on the same day from two of someone's profiles is one row, which is right:
it is seen either way.
A new file in another language has new titles, but those match episodes that
are already seen.

### Storage

- `import_jobs` gets a `review` state, outside the "one open import" rule, so
  a waiting inbox does not block another import.
- A new `import_rows` holds the rows, what they matched and what the user
  chose. Read by its owner, written by the server only (ADR-0022).
- `watches`, `follows` and `ratings` get a nullable `import_job_id`, for undo.
  Ratings only for TV Time, whose exports have them. Rating a title again makes
  the rating the user's own, and undo leaves it. TV Time imports from before
  this can't be undone.
- Undoing an import also deletes its rows, so the same file can be sent again.
- The titles as they were sent are deleted 30 days after an import is finished,
  leaving a fingerprint to recognise repeats. What is still unanswered after 90
  days is deleted too, and the page says so. The import itself stays on the
  imports page with its numbers, and can still be undone.
- Export and deletion (ADR-0017), DATA-MODEL and PRIVACY follow with the same
  migration.

### Limits

As ADR-0028: refused, never cut short. 20,000 rows per import, and five
imports a day, as now. Matching gets a budget of calls to TheTVDB per run of
the worker, so one big file can't slow the site for others: 600. The real file
took 1,850 and four runs, so about a quarter of an hour.

### The guide for agents

A public page, `/import/guide.md`, and a text to give the agent, with a "Copy"
button, where files are uploaded. The guide tells the agent to:

1. Use the service's own export if it has one.
2. Let the user sign in. Never ask for, type or store a password.
3. List the profiles and **ask which to take**. Never guess, and leave their
   names out of the file.
4. Write one CSV per service, in our format, with original or English titles,
   and season and episode numbers where the service shows them.
5. Leave out what it does not know. Never fill in a title, number or date by
   guessing. Leave out trailers, and what was barely started if that shows.
6. Say what it could not reach, so half a list is not taken for a whole one.
7. Leave the choice to add right away to the user, and never make it for them.

Both say plainly that some services don't allow automated access, and that it
is the user's account and choice. Neither names one: Netflix is reported to be
among them, and its terms have to be read before we write anything about it.

Tried once with an agent that had only the guide, on a made-up service: it
asked for the profile, read every page of the history, left out the trailer, the
barely started film and the show without episodes, and its file was read in
full.

### Asking an agent about the rest

"Ask your AI agent" in the inbox copies the open lines with instructions
(`lib/import/agent.ts`), and takes the agent's answer back as it is. It gives
no names of ours, only the lines as the file has them. Lines without a show's
name are not in it: only the user can know those.

Tried with the 395 lines of the real file that were open and an agent that had
only the text: it answered 390, 377 of them held up, and of those read by hand
only one show's numbering was in doubt.

### The MCP server, later

The same import with no file. To start, an agent can:

- send rows for a source, and say if the user wants sure matches added right
  away;
- ask how an import went, and which running shows came with it;
- pass on which of those the user wants to follow;
- ask what was sent last, so a repeated task sends only what is new.

**It can't delete anything, or answer what we are unsure of.** That stays with
the person, on the site.

To settle in its own plan:

- **Sign-in.** Supabase Auth has an OAuth 2.1 server, in beta, meant for this.
  An agent's token must not work as the user's own against our database API,
  where it could delete everything. This decides whether we can use it.
- Which agents can add a server that writes, and on which plans.
- Whether TheTVDB's licence covers showing its data in someone's agent.

## Work items

Each is one pull request. Nothing is linked for users before the fourth.

1. **`packages/title-match`** with unit tests on made-up rows for each lesson
   above. No real file is ever committed; this repository is public.
2. **Migration and worker**: the storage above, matching, accept and undo.
3. **The imports page and the inbox**, with an ADR for the decisions that
   held.
4. **The file**: our CSV and Netflix's, on `/import` beside TV Time. As there,
   seeing what a file contains is free and needs no account. Matching costs
   lookups, so it needs an account that can write. The reader has to skip lines
   without a title, and say so: the real file has one, and the server refuses
   them.
5. **The guide.**
6. **Look at the use**, then decide on the MCP server.

## Done when

- The same Netflix file gives at least 85% of named rows as sure or check.
- Of 200 "sure" rows picked at random and read by hand, none is wrong.
- Undo leaves the library exactly as it was, and importing the same file twice
  changes nothing.
- An agent given only the guide makes a file we accept, from a service without
  an export.

## Decisions

1. **Must every import be accepted by hand?** By default. The user can ask for
   sure matches to be added right away, on the site or through their agent.
   Guesses always wait for an answer.
2. **Should imported shows be followed?** The user is asked, and shows still
   running are suggested. Never without asking: following every show someone
   once tried would fill the feed.
3. **Do we store the profile's name?** No. The agent asks which to take, and
   nothing on our side needs the answer. It can also be the name of someone
   else in the house.
4. **Where does the guide stop?** General advice, with no steps for
   named services. Those would go stale, and be instructions for something the
   service may not allow.
5. **Is TV Time moved to the inbox too?** No. It works, and its
   episodes match exactly.
6. **Do we say when it is done?** By email, if the user asks for it when they
   start the import (ADR-0030).
