import { prefixEditDistanceWithin } from '../src/generic-utils';

describe('prefixEditDistanceWithin()', () => {
  test('exact prefixes and whole words need no edits', () => {
    expect(prefixEditDistanceWithin('lief', 'lieferando', 0)).toBe(true);
    expect(prefixEditDistanceWithin('amazon', 'amazon', 0)).toBe(true);
    expect(prefixEditDistanceWithin('', 'anything', 0)).toBe(true);
  });

  test('counts insertions, deletions, substitutions and swaps', () => {
    expect(prefixEditDistanceWithin('amzon', 'amazon', 1)).toBe(true);
    expect(prefixEditDistanceWithin('amaazon', 'amazon', 1)).toBe(true);
    expect(prefixEditDistanceWithin('amazen', 'amazon', 1)).toBe(true);
    expect(prefixEditDistanceWithin('amaozn', 'amazon', 1)).toBe(true);
    expect(prefixEditDistanceWithin('liefr', 'lieferando', 1)).toBe(true);
  });

  test('respects the limit', () => {
    expect(prefixEditDistanceWithin('amzn', 'amazon', 1)).toBe(false);
    expect(prefixEditDistanceWithin('amzn', 'amazon', 2)).toBe(true);
    expect(prefixEditDistanceWithin('costco', 'amazon', 2)).toBe(false);
    expect(prefixEditDistanceWithin('longword', 'lo', 2)).toBe(false);
  });
});
