import {
  attachmentFileName,
  linkBasename,
  resolveAttachmentFolder,
  uniquePath,
} from '../src/attachment-utils';

describe('resolveAttachmentFolder()', () => {
  test.each<[string, string | undefined, string, string]>([
    // An explicit setting wins.
    ['Finance/Receipts/', 'Attachments', 'ledger.ledger', 'Finance/Receipts'],
    // Obsidian's attachment folder + /receipts.
    ['', undefined, 'ledger.ledger', 'receipts'],
    ['', '', 'ledger.ledger', 'receipts'],
    ['', '/', 'ledger.ledger', 'receipts'],
    ['', 'Attachments', 'ledger.ledger', 'Attachments/receipts'],
    ['', './', 'Finance/ledger.ledger', 'Finance/receipts'],
    ['', './files', 'Finance/ledger.ledger', 'Finance/files/receipts'],
    ['', './files', 'ledger.ledger', 'files/receipts'],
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
