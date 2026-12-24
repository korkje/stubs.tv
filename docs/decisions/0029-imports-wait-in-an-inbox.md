# ADR-0029: Imports from anywhere wait in an inbox

- Status: accepted
- Date: 2026-12-24

## Context

TV Time's export carries TheTVDB's ids, so its import (ADR-0015) has little to
ask. Other services give a title and a date, often translated, sometimes with
no show name at all. Matching those is partly guesswork, and a wrong title in
someone's history is worse than a missing one. The plan, with what a real file
showed, is [docs/plans/import-inbox.md](../plans/import-inbox.md).

## Decision

1. **One list format, not an importer per service.** Every way in produces the
   same rows. `packages/title-match` matches them in the import worker.
2. **Nothing is added until the user says so.** Matches are sure, a guess, or
   not found, and the inbox keeps them apart. The user can ask, per import,
   for sure ones to be added right away. Guesses always wait.
3. **One answer covers one question.** Rows are bundled by the
   `import_waiting` view: a show, a film, a run of rows without a name, or a
   name we don't know. A known show is one question, also when only some of its
   rows could be placed. Picking a show opens all its rows beside its
   episodes, with those we could place filled in, so that it is settled in one
   go. What is left without an episode goes on waiting, as that show's.
4. **Undo goes by the import's id** on `watches`, `follows` and `ratings`. It
   removes what the import added and nothing else. TV Time's imports have it
   too, from when the column was added.
5. **The user's AI agent can answer, but not accept.** The inbox gives out the
   open lines as a text with instructions, and reads the answer back. The user
   carries both, so it needs no account, key or agreement with any service. An
   answer is looked up by the worker like any line. What holds up waits as a
   question of its own, never as sure and never added by itself; what doesn't
   leaves the line as it was. Ten rounds per import.
6. **Shows are followed only if the user picks them.** They are asked once per
   import, about shows still running.
7. **Imports are a page, not a settings tab.** `/app/import` lists them all and
   `/app/import/<id>` is the inbox, or TV Time's summary. A dot on the user
   menu says that something waits. The plan had a link in the feed; the dot
   shows on every page and takes no room there.

## Consequences

- The inbox is a client-held surface (ADR-0012). Every answer returns the whole
  inbox anew, and only the library is revalidated.
- `import_inbox()` returns the inbox as one JSON value, since a large import
  has more rows than the API returns at a time. It and the view run under the
  caller's row level security. Answers go through functions only the server
  may call (ADR-0022).
- An import of thousands of rows takes several runs of the worker, 5 minutes
  apart. The inbox can be answered while the rest is matched.
