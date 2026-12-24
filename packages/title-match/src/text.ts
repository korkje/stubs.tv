// Comparing titles the way a person would: case, accents and punctuation
// don't count.

/** Letters that don't come apart into a base letter and an accent. */
const LETTERS: Record<string, string> = {
  ø: "o",
  æ: "ae",
  œ: "oe",
  ß: "ss",
  ð: "d",
  þ: "th",
  ł: "l",
};

export function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/&/g, " and ")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[øæœßðþł]/g, (letter) => LETTERS[letter])
    .replace(/['’.]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** A title without what services and catalogues add to tell versions apart. */
export function normaliseTitle(title: string): string {
  return normalise(
    title
      .replace(/\((?:U\.?K\.?|U\.?S\.?A?\.?|\d{4})\)/gi, "")
      .replace(/\s[–-]\s(?:USA?|UK)$/i, "")
      .replace(/^Marvel['’]s\s/i, "")
  );
}

/** 1 for the same text, 0 for nothing in common (edit distance). */
export function similarity(a: string, b: string): number {
  if (!a || !b) return 0;
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = row[j];
      row[j] = Math.min(
        above + 1,
        row[j - 1] + 1,
        diagonal + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
      diagonal = above;
    }
  }
  return 1 - row[b.length] / Math.max(a.length, b.length);
}
