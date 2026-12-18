/**
 * roundCents rounds a monetary value to 2 decimal places, removing binary
 * floating point noise such as 0.1 + 0.2 === 0.30000000000000004.
 */
export const roundCents = (n: number): number =>
  Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * uniq returns the distinct values, in the order they first appear.
 */
export const uniq = <T>(values: T[]): T[] => [...new Set(values)];

/**
 * union returns the distinct values of all the arrays, in the order they first
 * appear.
 */
export const union = <T>(...arrays: T[][]): T[] => uniq(arrays.flat());

/**
 * getWithDefault retrieves a value from a map, setting the map to the provided
 * default if the key does not already have a value.
 */
export const getWithDefault = <K, T>(
  m: Map<K, T>,
  key: K,
  makeDefault: () => T,
): T => {
  const val = m.get(key);
  if (val !== undefined) {
    return val;
  }

  const newVal = makeDefault();
  m.set(key, newVal);
  return newVal;
};

/**
 * prefixEditDistanceWithin reports whether `word` is within `max` edits of some
 * prefix of `text` (the whole of `text` counts as a prefix). Insertions,
 * deletions, substitutions and swaps of two adjacent characters each count as
 * one edit. It stops early once every prefix is more than `max` edits away.
 */
export const prefixEditDistanceWithin = (
  word: string,
  text: string,
  max: number,
): boolean => {
  const m = word.length;
  const n = text.length;
  if (m === 0) {
    return true;
  }
  // rows[i][j] is the distance between word[0..i) and text[0..j). Only the
  // previous two rows are needed.
  let prev2: number[] = [];
  let prev: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur: number[] = new Array(n + 1);
    cur[0] = i;
    let rowMin = cur[0];
    for (let j = 1; j <= n; j++) {
      const cost = word[i - 1] === text[j - 1] ? 0 : 1;
      let d = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (
        i > 1 &&
        j > 1 &&
        word[i - 1] === text[j - 2] &&
        word[i - 2] === text[j - 1]
      ) {
        d = Math.min(d, prev2[j - 2] + 1);
      }
      cur[j] = d;
      rowMin = Math.min(rowMin, d);
    }
    if (rowMin > max) {
      return false;
    }
    prev2 = prev;
    prev = cur;
  }
  return Math.min(...prev) <= max;
};
