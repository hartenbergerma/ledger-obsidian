import { TransactionKind } from '../transaction-utils';
import React from 'react';

/**
 * Shared machinery for the card-based lists (transactions and recurring
 * transactions), used on both mobile and desktop.
 *
 * A list picks one of three card layouts depending on how much room there is:
 *
 * - compact (phones): the pieces stacked on the left, the amount (and any
 *   action button) on the right.
 * - tall (only used by lists with more details than fit on one line): like
 *   medium, but each detail gets its own line below `date payee`.
 * - medium: `date payee` with the details below it on the left, the amount
 *   (and any action button) on the right.
 * - wide: everything on a single line, with aligned columns.
 *
 * The choice is made from the real (unwrapped) widths of each piece, measured
 * in a hidden layer: every element carrying a `data-measure="<name>"`
 * attribute contributes to the width of column `<name>`, which is the width of
 * its longest entry. A layout is only used when those columns fit side by
 * side, so the columns always stay aligned across cards.
 */
export type CardLayout = 'compact' | 'tall' | 'medium' | 'wide';

// Horizontal gap between the pieces of a medium/wide card row.
export const CARD_GAP = 12;
// Horizontal padding (10px each side) plus the 1px borders of a card.
const CARD_CHROME = 22;

/** Column name → width (px) of the longest entry in that column. */
export type ColumnWidths = Record<string, number>;

export interface CardLayoutChoice {
  layout: CardLayout;
  // Column widths (px) applied as `--ledger-card-<name>-w` CSS variables to
  // keep the pieces aligned across cards.
  widths?: ColumnWidths;
}

/**
 * A layout chooser gets the measured column widths and a `fits` check against
 * the width available inside a card, and returns the roomiest layout that
 * fits.
 */
export type CardLayoutChooser = (
  widths: ColumnWidths,
  fits: (needed: number) => boolean,
) => CardLayoutChoice;

const sameChoice = (a: CardLayoutChoice, b: CardLayoutChoice): boolean =>
  a.layout === b.layout &&
  JSON.stringify(a.widths ?? {}) === JSON.stringify(b.widths ?? {});

/**
 * useCardLayout measures the hidden layer and watches the list's width,
 * returning the layout to render. The measurements only depend on the rows
 * (not on the chosen layout), so switching layouts can't feed back into the
 * decision.
 */
export const useCardLayout = (
  rootRef: React.RefObject<HTMLDivElement>,
  measureRef: React.RefObject<HTMLDivElement>,
  rowsKey: unknown,
  choose: CardLayoutChooser,
): CardLayoutChoice => {
  const [choice, setChoice] = React.useState<CardLayoutChoice>({
    layout: 'compact',
  });
  const measured = React.useRef<ColumnWidths | null>(null);

  const update = React.useCallback(() => {
    const root = rootRef.current;
    const widths = measured.current;
    let next: CardLayoutChoice = { layout: 'compact' };
    if (root && widths && root.clientWidth > 0) {
      const avail = root.clientWidth - CARD_CHROME;
      // Round up and add a pixel of slack so sub-pixel widths never wrap.
      next = choose(widths, (needed) => Math.ceil(needed) + 1 <= avail);
    }
    setChoice((prev) => (sameChoice(prev, next) ? prev : next));
  }, [rootRef, choose]);

  React.useLayoutEffect(() => {
    const layer = measureRef.current;
    if (!layer) {
      measured.current = null;
    } else {
      const widths: ColumnWidths = {};
      layer.querySelectorAll<HTMLElement>('[data-measure]').forEach((el) => {
        const name = el.dataset.measure ?? '';
        const width = Math.ceil(el.getBoundingClientRect().width);
        widths[name] = Math.max(widths[name] ?? 0, width);
      });
      measured.current = widths;
    }
    update();
  }, [rowsKey, measureRef, update]);

  React.useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(() => update());
    observer.observe(root);
    return () => observer.disconnect();
  }, [rootRef, update]);

  return choice;
};

/**
 * cardListProps returns the className and the column width CSS variables to
 * put on the list's root element for the chosen layout.
 */
export const cardListProps = (
  choice: CardLayoutChoice,
): { className: string; style: React.CSSProperties } => {
  const style: Record<string, string> = {};
  Object.entries(choice.widths ?? {}).forEach(([name, width]) => {
    style[`--ledger-card-${name}-w`] = `${width}px`;
  });
  return {
    className: `ledger-card-layout-${choice.layout}`,
    style: style as React.CSSProperties,
  };
};

/**
 * cardEditProps makes a whole card open its edit form: on click, and on
 * Enter/Space when focused. Clicks on interactive elements inside the card
 * (e.g. a tag pill that filters the list, or the Add/Skip button) keep their
 * own behaviour.
 */
export const cardEditProps = (
  onEdit: () => void,
): {
  role: string;
  tabIndex: number;
  onClick: (e: React.MouseEvent<HTMLElement>) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => void;
} => ({
  role: 'button',
  tabIndex: 0,
  onClick: (e) => {
    const target = e.target as HTMLElement;
    const inner = target.closest('button, a, input, .clickable');
    if (inner && inner !== e.currentTarget && e.currentTarget.contains(inner)) {
      return;
    }
    onEdit();
  },
  onKeyDown: (e) => {
    if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      onEdit();
    }
  },
});

/**
 * Subtle kind markers: the amount is tinted green (income), red (expense) or
 * muted (transfer). Future (not yet happened) transactions are greyed out.
 */
const kindColor = (kind: TransactionKind): string =>
  kind === 'income'
    ? 'color-mix(in srgb, var(--color-green, #2e9e5b) 55%, var(--text-normal))'
    : kind === 'expense'
      ? 'color-mix(in srgb, var(--color-red, #d2504b) 55%, var(--text-normal))'
      : 'var(--text-muted)';

export const kindLabel = (kind: TransactionKind): string =>
  kind === 'income' ? 'Income' : kind === 'expense' ? 'Expense' : 'Transfer';

/**
 * cardListStyles holds the styles shared by every card list. It is meant to be
 * interpolated into the list's styled root element.
 */
export const cardListStyles = `
  position: relative;
  /* Don't let the cards' unwrapped content set the list's minimum width.
     Otherwise, inside a flex parent (the desktop dashboard), a wide layout
     keeps the list from shrinking with the window, so the resize observer
     never sees it get narrower and the layout never steps down. */
  contain: inline-size;
  min-width: 0;

  .ledger-kind-income { --kind-color: ${kindColor('income')}; }
  .ledger-kind-expense { --kind-color: ${kindColor('expense')}; }
  .ledger-kind-transfer { --kind-color: ${kindColor('transfer')}; }
  .ledger-card-future { opacity: 0.45; font-style: italic; }

  .ledger-card {
    border: 1px solid var(--background-modifier-border);
    border-radius: 6px;
    padding: 8px 10px;
    margin-bottom: 8px;
    /* The whole card opens the edit form. */
    cursor: pointer;
  }

  .ledger-card:hover {
    background: var(--background-secondary);
  }

  .ledger-card:focus-visible {
    outline: 2px solid var(--interactive-accent);
    outline-offset: 1px;
  }

  /* Compact: the pieces stacked on the left, the amount (and possibly the
     action buttons) on the right. min-width:0 lets long account names wrap
     inside the flex row instead of overflowing. */
  .ledger-card-body {
    display: flex;
    align-items: stretch;
    gap: 8px;
  }

  .ledger-card-info {
    flex-grow: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .ledger-card-side {
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    justify-content: space-between;
    gap: 8px;
  }

  .ledger-card-payee {
    display: flex;
    flex-wrap: wrap;
    /* Vertically center pills against the payee text. */
    align-items: center;
    gap: 4px;
    font-weight: bold;
    overflow-wrap: anywhere;
  }

  /* A little extra breathing room before the first pill (on top of the gap). */
  .ledger-card-payee-name {
    margin-right: 4px;
  }

  .ledger-card-date {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--text-muted);
    font-size: 0.85em;
    white-space: nowrap;
  }

  /* Secondary text: accounts, schedules and the like. */
  .ledger-card-text {
    color: var(--text-muted);
    font-size: 0.85em;
    overflow-wrap: anywhere;
  }

  .ledger-card-accounts {
    display: flex;
    flex-direction: column;
  }

  /* In the medium and wide layouts "from ➜ to" reads as one line. */
  .ledger-card-accounts.is-inline {
    flex-direction: row;
    flex-wrap: wrap;
    column-gap: 0.3em;
  }

  .ledger-card-total {
    white-space: nowrap;
    color: var(--kind-color);
  }

  .ledger-card-actions {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    white-space: nowrap;
  }

  /* Medium and wide: a single horizontal row of pieces. The amount is pushed
     to the right edge, followed by the action buttons. */
  .ledger-card-row {
    display: flex;
    align-items: center;
    gap: ${CARD_GAP}px;
  }

  .ledger-card-row > * {
    flex-shrink: 0;
  }

  .ledger-card-row .ledger-card-date {
    width: var(--ledger-card-date-w, auto);
  }

  .ledger-card-row .ledger-card-payee,
  .ledger-card-row .ledger-card-text {
    flex-wrap: nowrap;
    overflow-wrap: normal;
    white-space: nowrap;
  }

  .ledger-card-row .ledger-card-total {
    margin-left: auto;
    text-align: right;
    min-width: var(--ledger-card-total-w, auto);
  }

  /* Medium: the left block (date + payee, with the details right below) is
     vertically centered against the amount and action buttons. */
  .ledger-card-row > .ledger-card-left {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }

  /* Reserve the height of a pill line (pill text is 0.75em at line-height
     1.6, plus 1px borders and 2px vertical margins; the recurring pill's icon
     is 19px), so cards with and without pills space the same. */
  .ledger-card-top {
    display: flex;
    align-items: center;
    gap: ${CARD_GAP}px;
    min-height: max(calc(1.2em + 6px), 25px);
  }

  .ledger-card-top > .ledger-card-date {
    flex-shrink: 0;
  }

  .ledger-card-top > .ledger-card-payee {
    flex: 1 1 auto;
    min-width: 0;
  }

  /* Keep the details snug under the payee line. */
  .ledger-card-left > .ledger-card-text {
    line-height: 1.25;
  }

  /* Wide: the payee column gets the width of the longest payee so the
     following columns line up across cards. */
  &.ledger-card-layout-wide .ledger-card-row > .ledger-card-payee {
    width: var(--ledger-card-payee-w, auto);
  }

  .ledger-card-more {
    width: 100%;
  }

  /* Hidden layer holding an unwrapped copy of each visible row's pieces, used
     only to measure their natural widths. */
  .ledger-card-measure {
    position: absolute;
    top: 0;
    left: 0;
    width: 0;
    height: 0;
    overflow: hidden;
    visibility: hidden;
    pointer-events: none;
  }

  .ledger-card-measure [data-measure] {
    display: inline-flex;
    flex-wrap: nowrap;
    flex-direction: row;
    width: max-content;
    white-space: nowrap;
    overflow-wrap: normal;
  }
`;
