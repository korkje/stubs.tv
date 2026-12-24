// @stubs/title-match — finds the episode or film behind a line of someone's
// watch history (docs/plans/import-inbox.md). Pure: no network, no database.
// The caller says how titles are looked up.

export { groupRows } from "./group";
export { matchGroup } from "./match";
export { isNameless, languagesOf, seasonOf } from "./read";
export { assignRun, runLengths } from "./runs";
export type {
  Episode,
  EpisodeMatch,
  HistoryRow,
  MovieMatch,
  NotFound,
  RowMatch,
  Title,
  TitleSource,
  Trailer,
  Why,
} from "./types";
