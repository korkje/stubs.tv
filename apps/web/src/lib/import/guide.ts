// What an AI agent needs to know to write a file we can read
// (docs/plans/import-inbox.md). General advice only: steps for a named service
// would go stale, and could be steps for something it doesn't allow.
// guide.test.ts holds it to what history-file.ts reads.

import { MAX_ROWS } from "./limits";

/** What the user gives their agent. */
export const guidePrompt = (origin: string) =>
  `Read ${origin}/import/guide.md and follow it to make a file of what I have watched. Start by asking me which services I use.`;

export const importGuide = (
  origin: string
) => `# Make a watch history file for stubs.tv

You are helping someone move their watch history to stubs.tv, a tracker for
movies and TV. You make one CSV file per streaming service. They upload it at
${origin}/app/import, where stubs.tv matches each line to a movie or an
episode, and they look over the result before it is added.

A missing line does little harm. A wrong one puts something in their history
that they never watched. When in doubt, leave it out and tell them.

## Before you start

1. **Ask which services to take**, if they haven't said.
2. **Look for the service's own export first.** If it lets people download
   their history, that is quicker and more complete than reading its pages.
   Netflix's file, downloaded for one profile, can be uploaded as it is.
3. **Some services don't allow automated access to their site.** Say so before
   you open one, and let the person decide. It is their account. If they would
   rather not, they can export the history themselves, or paste it to you.

## Reading the history

4. **Let them sign in themselves.** Never ask for, type or store a password or
   a code.
5. **Ask which profiles to take.** List those you see. Never guess whose is
   whose, and leave their names out of the file and its name. If they take
   more than one, put them in the same file.
6. **Only read.** Don't play, remove, rate or change anything.
7. **Get all of it.** Histories often load more as you scroll, or sit behind a
   "show more" button. A "continue watching" row is not a history.

## The file

CSV in UTF-8, with a comma between columns. The first line names the columns:

~~~csv
title,type,season,episode,episode_title,year,watched_on
Arrival,movie,,,,2016,2024-11-02
Severance,episode,1,2,Half Loop,,2025-01-18
"Good Night, and Good Luck.",movie,,,,2005,
~~~

| Column | |
|---|---|
| title | The movie or the show. The only one that has to be filled in |
| type | movie or episode |
| season, episode | Numbers. Specials are season 0 |
| episode_title | The name of the episode |
| year | The year the movie came out. Leave it empty for episodes |
| watched_on | The day it was watched, as YYYY-MM-DD |

- One line is one movie or one episode. If the service only names the show and
  not which episodes, leave it out and tell them.
- Put quotation marks around a value that has a comma or a line break in it,
  and write a quotation mark inside it twice.
- Use the English or original title if the service shows it. Otherwise, copy
  the title as it is. Don't translate it yourself.
- Leave a cell empty when you don't know. Never fill in a title, number, year or
  date from memory or by guessing. No date is fine: it counts as seen on an
  unknown day.
- Leave out trailers, and what was barely started, if the service shows that.
- At most ${MAX_ROWS.toLocaleString("en")} lines in a file. Split a longer one.

Name the file after the service, such as disney-plus.csv.

## When you are done

8. **Say what is in it**: how many movies and episodes, and from when to when.
9. **Say what is not**: what you couldn't reach, read or place, and how far back
   the service went. Half a history must not be taken for a whole one.
10. **Let them upload it** at ${origin}/app/import. If they ask you to do it,
    there is a box for adding sure matches right away. Leave it unticked unless
    they asked for that. Don't answer the questions that follow for them.

To do this again later, include only what is new, or everything. Lines that
were sent before are recognised and not counted twice, as long as they are
written the same way and "Where is it from?" has the same answer.
`;
