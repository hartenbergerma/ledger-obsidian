import {
  attachmentFileName,
  linkBasename,
  renamedPath,
  renameLinks,
  resolveAttachmentFolder,
  uniquePath,
} from '../src/attachment-utils';

describe('resolveAttachmentFolder()', () => {
  test.each<[string, string | undefined, string, string]>([
    // An explicit setting wins.
    ['Finance/Receipts/', 'Attachments', 'ledger.ledger', 'Finance/Receipts'],
    // Obsidian's attachment folder + /ledger.
    ['', undefined, 'ledger.ledger', 'ledger'],
    ['', '', 'ledger.ledger', 'ledger'],
    ['', '/', 'ledger.ledger', 'ledger'],
    ['', 'Attachments', 'ledger.ledger', 'Attachments/ledger'],
    ['', './', 'Finance/ledger.ledger', 'Finance/ledger'],
    ['', './files', 'Finance/ledger.ledger', 'Finance/files/ledger'],
    ['', './files', 'ledger.ledger', 'files/ledger'],
  ])('(%p, %p, %p) === %p', (setting, obsidian, ledger, expected) => {
    expect(resolveAttachmentFolder(setting, obsidian, ledger)).toEqual(
      expected,
    );
  });
});

describe('attachmentFileName()', () => {
  test('uses date, payee and the original extension', () => {
    expect(attachmentFileName('2026-12-13', 'Rewe', 'IMG_1234.JPG')).toEqual(
      '2026-12-13 Rewe.jpg',
    );
  });
  test('removes characters that break links, tags or paths', () => {
    expect(
      attachmentFileName('2026-12-13', 'A/B #1 [x]|y: z?', 'r.pdf'),
    ).toEqual('2026-12-13 AB 1 xy z.pdf');
  });
  test('falls back to jpg without an extension', () => {
    expect(attachmentFileName('2026-12-13', 'Shop', 'image')).toEqual(
      '2026-12-13 Shop.jpg',
    );
  });
});

describe('uniquePath()', () => {
  test('returns the plain path when free', () => {
    expect(uniquePath('receipts', 'a.jpg', () => false)).toEqual(
      'receipts/a.jpg',
    );
  });
  test('numbers the name until it is free', () => {
    const taken = new Set(['receipts/a.jpg', 'receipts/a 1.jpg']);
    expect(uniquePath('receipts', 'a.jpg', (p) => taken.has(p))).toEqual(
      'receipts/a 2.jpg',
    );
  });
  test('works in the vault root', () => {
    expect(uniquePath('', 'a.jpg', () => false)).toEqual('a.jpg');
  });
});

test('linkBasename()', () => {
  expect(linkBasename('a/b/c d.jpg')).toEqual('c d.jpg');
  expect(linkBasename('c.jpg')).toEqual('c.jpg');
});

describe('renameLinks()', () => {
  const ledger = [
    '2026-12-01 Rewe',
    '    ; food [[Attachments/ledger/a b.jpg]] #home',
    '2026-12-02 Shop',
    '    ; [[Attachments/ledger/sub/c.pdf]]',
    '2026-12-03 Other',
    '    ; [[Attachments/ledger-old/d.jpg]] [[Notes/x.png]]',
  ].join('\n');

  test('updates links to a renamed file', () => {
    const { contents, count } = renameLinks(
      ledger,
      'Attachments/ledger/a b.jpg',
      'Attachments/ledger/2026-12-01 Rewe.jpg',
    );
    expect(count).toBe(1);
    expect(contents).toContain(
      '; food [[Attachments/ledger/2026-12-01 Rewe.jpg]] #home',
    );
  });

  test('updates links to files inside a renamed folder only', () => {
    const { contents, count } = renameLinks(
      ledger,
      'Attachments/ledger',
      'Files/ledger',
    );
    expect(count).toBe(2);
    expect(contents).toContain('[[Files/ledger/a b.jpg]]');
    expect(contents).toContain('[[Files/ledger/sub/c.pdf]]');
    // A folder that merely shares the prefix is left alone.
    expect(contents).toContain('[[Attachments/ledger-old/d.jpg]]');
  });

  test('leaves unrelated contents untouched', () => {
    expect(renameLinks(ledger, 'Nope/z.jpg', 'Nope/y.jpg')).toEqual({
      contents: ledger,
      count: 0,
    });
  });
});

describe('renamedPath()', () => {
  test.each<[string, string, string, string | undefined]>([
    [
      'Finance/ledger.ledger',
      'Finance/ledger.ledger',
      'Finance/2026.ledger',
      'Finance/2026.ledger',
    ],
    ['Finance/ledger.ledger', 'Finance', 'Money', 'Money/ledger.ledger'],
    ['Finance/ledger.ledger', 'Fin', 'Money', undefined],
    ['Finance/ledger.ledger', 'Other.md', 'Other2.md', undefined],
  ])('(%p, %p, %p) === %p', (path, oldPath, newPath, expected) => {
    expect(renamedPath(path, oldPath, newPath)).toEqual(expected);
  });
});
