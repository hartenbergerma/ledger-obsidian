/**
 * roundCents rounds a monetary value to 2 decimal places, removing binary
 * floating point noise such as 0.1 + 0.2 === 0.30000000000000004.
 */
export const roundCents = (n: number): number =>
  Math.round((n + Number.EPSILON) * 100) / 100;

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
