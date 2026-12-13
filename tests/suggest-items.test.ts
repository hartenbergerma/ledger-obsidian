import { SuggestItem, withTypedValue } from '../src/ui/suggest-items';

const item = (value: string): SuggestItem => ({ value, group: 0 });

describe('withTypedValue()', () => {
  const amazonPrime = item('Amazon Prime');
  const rewe = item('REWE');
  const all = [amazonPrime, rewe];

  test('puts a new name first, above similar suggestions', () => {
    expect(withTypedValue([amazonPrime], all, ' Amazon ')).toEqual([
      { value: 'Amazon', group: 0, isNew: true },
      amazonPrime,
    ]);
  });

  test('puts an existing name first, ignoring case and spacing', () => {
    expect(withTypedValue([amazonPrime, rewe], all, 'rewe ')).toEqual([
      rewe,
      amazonPrime,
    ]);
    expect(withTypedValue([], all, 'amazon   prime')).toEqual([amazonPrime]);
  });

  test('leaves the matches alone for an empty query', () => {
    expect(withTypedValue(all, all, '  ')).toEqual(all);
  });
});
