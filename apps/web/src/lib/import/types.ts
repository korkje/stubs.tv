// Shapes shared between the import actions, the background worker and the
// UI. The jsonb columns on import_jobs are owned here: the database stores
// them opaquely, the app gives them meaning.

/** Lives in import_jobs.counts. Phase 1 writes the totals; the worker
 * advances seriesDone/episodesMatched as it materialises intents. */
export interface ImportCounts {
  shows: number;
  episodes: number;
  movies: number;
  /** TV Time to-watch films — not imported (no watchlist here yet), but
   * the summary must say so rather than let them silently vanish. */
  moviesWatchlisted: number;
  follows: number;
  ratings: number;
  seriesTotal: number;
  seriesDone: number;
  /** Failed attempts per `series:<id>` or `film:<intent id>`, kept across
   * worker ticks so that a title the provider keeps failing on is given up
   * on (parked as unmatched) instead of holding the import open. Written by
   * the worker only. */
  failures?: Record<string, number>;
}

/** Lives in import_jobs.counts for an import from anywhere. How its rows are
 * doing is counted from import_rows. */
export interface InboxCounts {
  /** Rows taken in. */
  rows: number;
  /** Rows sent before, and left as they were. */
  repeats: number;
  /** Rows deleted because nobody answered in time (import_sweep). */
  expired?: number;
}

/** One row of the polled progress/status payload. */
export interface ImportStatus {
  jobId: number;
  source: string;
  status: "queued" | "running" | "done" | "failed";
  counts: ImportCounts;
  createdAt: string;
  finishedAt: string | null;
  /** Live intent tallies, so the progress bar moves between counts writes. */
  episodesPending: number;
  episodesMatched: number;
  episodesUnmatched: number;
  moviesPending: number;
  moviesMatched: number;
  moviesUnmatched: number;
  moviesSkipped: number;
}

/** A TVDB candidate offered for a manual movie pick. */
export interface MovieCandidate {
  providerId: string;
  name: string;
  year: number | null;
  posterUrl: string | null;
}

/** A show or film as the inbox shows it. */
export interface InboxTitle {
  id: number;
  name: string;
  posterUrl: string | null;
}

/** One question of an import's inbox, and the rows its answer covers. */
export interface InboxBundle {
  id: string;
  match: "sure" | "check" | "not-found" | "nameless";
  /** Rows, and the different episodes or films they are. */
  lines: number;
  titles: number;
  /** Rows of which we don't know the episode. */
  unplaced: number;
  ids: number[];
  /** Watched between these, YYYY-MM-DD. */
  first: string | null;
  last: string | null;
  /** The first row as it was sent. */
  title: string;
  series: InboxTitle | null;
  seasons: number[];
  /** Why in @stubs/title-match. */
  whys: string[];
  /** What a row may be, best first. */
  films: (InboxTitle & { year: number | null })[] | null;
  /** How long each season of a run without a name is. */
  run: number[] | null;
}

export interface Inbox {
  jobId: number;
  source: string;
  status: string;
  createdAt: string;
  counts: InboxCounts;
  /** Rows by what became of them. */
  tally: Partial<Record<"pending" | "waiting" | "added" | "seen" | "dropped", number>>;
  /** Titles it has added to the library. */
  added: number;
  bundles: InboxBundle[];
  /** Running shows it has brought in, to choose which to follow. */
  follow: (InboxTitle & { last: string | null })[];
}

/** A line for the user's AI agent, as the file has it. */
export interface OpenLine {
  line: number;
  title: string;
  type: string | null;
  season: number | null;
  episode: number | null;
  episodeTitle: string | null;
  year: number | null;
  watchedOn: string | null;
}

/** One line of a show, and the episode it is as far as we know. */
export interface ShowLine {
  id: number;
  title: string;
  watchedOn: string | null;
  /** The season it names itself. */
  season: number | null;
  /** An episode's key (episodes.ts). */
  episode: string | null;
}

export interface ShowEpisode {
  key: string;
  season: number;
  number: number;
  name: string | null;
  /** Another line of this import is this one already. */
  taken: boolean;
}

/** A show the user picked, with all its lines, to settle in one go. */
export interface ShowChoice {
  show: { id: number; name: string };
  lines: ShowLine[];
  /** In order, the specials last. */
  episodes: ShowEpisode[];
}

/** A row of a bundle beside what we took it for. */
export interface InboxLine {
  id: number;
  title: string;
  watchedOn: string | null;
  /** "S2 E3 · Salt", or a film's name and year. */
  matched: string | null;
}
