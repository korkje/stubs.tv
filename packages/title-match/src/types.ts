/** One line of history, from whatever file or agent it came. */
export interface HistoryRow {
  /** The caller's own, handed back with the match. */
  id: number;
  /** The film or show, or the service's whole line ("Show: Season 1: Pilot"). */
  title: string;
  type: "movie" | "episode" | null;
  season: number | null;
  episode: number | null;
  episodeTitle: string | null;
  /** Release year. */
  year: number | null;
  /** YYYY-MM-DD. */
  watchedOn: string | null;
}

/** A show or film as a search finds it. */
export interface Title {
  id: string;
  name: string;
  /** In its own language, when that is not `name`. */
  originalName: string | null;
  year: number | null;
  /** Its name in every language known. */
  names: string[];
  /** Other names it goes by. Looser: they are shared between titles. */
  aliases: string[];
}

export interface Episode {
  season: number;
  number: number;
  /** YYYY-MM-DD. */
  aired: string | null;
  /** Its title in the languages worth trying. */
  names: string[];
}

/** Where titles are looked up. Called for the same thing more than once, so
 *  an implementation should remember its answers. */
export interface TitleSource {
  findShows(query: string): Promise<Title[]>;
  findMovies(query: string): Promise<Title[]>;
  getEpisodes(showId: string): Promise<Episode[]>;
}

/** What a match rests on. */
export type Why =
  /** The episode's or film's title is the same. */
  | "title"
  /** Its number is given. */
  | "number"
  /** The title is nearly the same. */
  | "similar"
  /** The title is right, but not in the season the line names. */
  | "other-season"
  /** A whole season was seen, and this is its place in it. */
  | "order";

export interface EpisodeMatch {
  row: HistoryRow;
  kind: "episode";
  /** Sure is safe to add unseen. Anything else is a guess to ask about. */
  sure: boolean;
  why: Why;
  show: Title;
  season: number;
  number: number;
}

export interface MovieMatch {
  row: HistoryRow;
  kind: "movie";
  sure: boolean;
  /** Best first; more than one when only the user can tell. */
  candidates: Title[];
}

export interface NotFound {
  row: HistoryRow;
  kind: "not-found";
  /** The show, when it is only the episode that is unknown. */
  show: Title | null;
}

/** Listed by some services beside what was watched. */
export interface Trailer {
  row: HistoryRow;
  kind: "trailer";
}

export type RowMatch = EpisodeMatch | MovieMatch | NotFound | Trailer;
