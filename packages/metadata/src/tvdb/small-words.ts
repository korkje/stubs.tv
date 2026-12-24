/** The words TheTVDB's search leaves out of its index, as search engines do. */
const SMALL = new Set(
  (
    "a an and are as at be but by for if in into is it no not of on or such " +
    "that the their then there these they this to was will with"
  ).split(" ")
);

/**
 * TheTVDB finds nothing for a long title with several small words in it, not
 * even for its own: "Seeking a Friend for the End of the World" has no
 * results, "Seeking Friend End World" has the film. Null when there is nothing
 * to leave out, or nothing would be left.
 */
export function withoutSmallWords(query: string): string | null {
  const words = query.split(/\s+/).filter(Boolean);
  const kept = words.filter(
    (word) => !SMALL.has(word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""))
  );
  return kept.length > 0 && kept.length < words.length ? kept.join(" ") : null;
}
