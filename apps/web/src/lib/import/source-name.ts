/** How an import's source is shown. TV Time's files have their own names. */
export function sourceName(source: string): string {
  return source.startsWith("tvtime-") ? "TV Time" : source;
}
