const ABBREVIATIONS = [
  "e.g.",
  "i.e.",
  "etc.",
  "vs.",
  "approx.",
  "no.",
  "fig.",
  "dr.",
  "mr.",
  "mrs.",
  "ms.",
  "vol.",
  "et al.",
];

function endsWithAbbreviation(text: string): boolean {
  const lower = text.toLowerCase();
  return ABBREVIATIONS.some((abbr) => lower.endsWith(abbr));
}

/**
 * Splits clinical text into individual sentences for list-style display.
 * Splits on sentence-ending punctuation followed by a capital letter or
 * digit, on bullet markers (•), and on en-dash sub-items (−) that FDA
 * labels use for nested lists. A second pass re-merges any split that
 * landed right after a known abbreviation rather than a genuine boundary.
 *
 * Note: FDA label text from openFDA is flattened plain text with the
 * original HTML list structure stripped out. When a source list has no
 * punctuation or bullet between items (rare, but occurs), there's no
 * reliable signal left to split on -- attempting to guess via capitalization
 * alone would cause more incorrect splits elsewhere than it fixes here, so
 * those specific cases remain as denser paragraphs rather than clean lists.
 */
export function splitIntoSentences(text: string): string[] {
  const rawParts = text
    .split(/(?<=[.!?])\s+(?=[A-Z0-9])|\s*•\s*|\s*−\s*/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  const merged: string[] = [];
  for (const part of rawParts) {
    const prev = merged[merged.length - 1];
    if (prev && endsWithAbbreviation(prev)) {
      merged[merged.length - 1] = `${prev} ${part}`;
    } else {
      merged.push(part);
    }
  }

  return merged;
}
