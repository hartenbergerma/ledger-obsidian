export interface SuggestItem {
  value: string;
  // 0 for the main suggestions, 1 for the "other" group.
  group: 0 | 1;
  // The row for the typed text itself, when it is not an existing value.
  isNew?: boolean;
}

/** Compares names ignoring case and extra whitespace. */
const normalizeName = (s: string): string =>
  s.trim().replace(/\s+/g, ' ').toLocaleLowerCase();

/**
 * withTypedValue puts what the user typed at the top of the suggestions, so
 * that Enter keeps it instead of picking a similar suggestion (e.g. typing
 * "Amazon" while "Amazon Prime" exists).
 *
 * If the typed text names an existing value (ignoring case and extra
 * whitespace), that value goes to the top instead, so Enter takes its
 * existing spelling rather than adding a near-duplicate. An empty query
 * leaves the matches as they are.
 */
export const withTypedValue = (
  matches: SuggestItem[],
  all: SuggestItem[],
  query: string,
): SuggestItem[] => {
  const typed = normalizeName(query);
  if (typed === '') {
    return matches;
  }
  const existing = all.find((i) => normalizeName(i.value) === typed);
  if (existing) {
    return [existing, ...matches.filter((i) => i !== existing)];
  }
  return [{ value: query.trim(), group: 0, isNew: true }, ...matches];
};
