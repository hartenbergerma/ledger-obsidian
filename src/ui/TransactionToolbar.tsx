import { TagFilter } from './Tag';
import { Platform, setIcon } from 'obsidian';
import React from 'react';
import styled from 'styled-components';

/**
 * SearchIcon is the magnifying-glass glyph used for the transaction search
 * control.
 */
const SearchIcon: React.FC<{ size?: number }> = ({
  size = 16,
}): JSX.Element => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="11" cy="11" r="7" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
);

const ToolbarStyle = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 4px 0 12px;

  /* Round icon buttons, shared by the search and add controls. */
  .ledger-icon-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    padding: 0;
    margin: 0;
    border-radius: 50%;
    flex-shrink: 0;
    -webkit-appearance: none;
    appearance: none;
  }

  /* Explicit size and display so the icon can't collapse on platforms with
     their own default svg/button styling (seen on iPad). */
  .ledger-icon-button svg {
    display: block !important;
    flex-shrink: 0;
    width: 18px !important;
    height: 18px !important;
  }

  /* The search control and (while the search is open) the tag filter share
     the main area on the left; the add button is pinned to the right of the
     first line. The tag filter sits beside the search bar when both fit and
     only wraps below it when they don't. */
  .ledger-toolbar-main {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }

  .ledger-search {
    flex: 0 0 auto;
  }

  .ledger-search-bar {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 2px 8px;
    background: var(--background-modifier-form-field);
    border: 1px solid var(--background-modifier-border);
    border-radius: 6px;
  }

  .ledger-search-bar svg {
    flex-shrink: 0;
    color: var(--text-muted);
  }

  .ledger-search-input {
    border: none;
    background: transparent;
    width: 100%;
    min-width: 0;
    margin: 0;
    padding: 4px 0;
  }

  .ledger-search-input:focus {
    box-shadow: none;
  }

  .ledger-search-clear {
    flex-shrink: 0;
    margin: 0;
    /* Generous hit area; negative margins let it extend over the bar padding. */
    min-width: 36px;
    min-height: 32px;
    padding: 0 10px;
    margin: -4px -8px -4px 0;
    background: transparent;
    border: none;
    box-shadow: none;
    color: var(--text-muted);
    cursor: pointer;
    font-size: 1.1em;
    line-height: 1;
  }

  .ledger-search-clear:hover {
    color: var(--text-normal);
  }

  /* Expanded search: a search bar that grows up to a comfortable width. */
  &.ledger-toolbar-search-open .ledger-search {
    flex: 1 1 220px;
    max-width: 320px;
  }

  &.ledger-toolbar-search-open .ledger-search-bar {
    display: flex;
  }

  /* The tag filter sits next to the search bar only if all of its pills fit
     there on one line: its flex basis is its unwrapped (one-line) width, so
     otherwise the whole filter moves to the line below, where it may shrink
     and wrap its pills. */
  .ledger-toolbar-tags {
    flex: 1 1 auto;
    min-width: 0;
  }

  /* The tag filter supplies its own outer margin when standalone; inside the
     toolbar the toolbar owns the spacing, so drop it. */
  .ledger-toolbar-tags .ledger-tag-filter {
    margin: 0;
  }

  .ledger-toolbar-add {
    flex: 0 0 auto;
    margin: 0 0 0 auto;
  }

  /* Larger, easier touch targets for the round buttons on mobile. */
  &.ledger-toolbar-mobile .ledger-icon-button {
    width: 40px;
    height: 40px;
  }
`;

const SearchControl: React.FC<{
  open: boolean;
  onOpen: () => void;
  onClear: () => void;
  onEscape: () => void;
  value: string;
  onChange: (value: string) => void;
}> = ({ open, onOpen, onClear, onEscape, value, onChange }): JSX.Element => {
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    }
  }, [open]);

  if (!open) {
    return (
      <div className="ledger-search">
        <button
          type="button"
          className="ledger-search-button ledger-icon-button"
          onClick={onOpen}
          title="Search and filter transactions"
          aria-label="Search and filter transactions"
        >
          <SearchIcon size={18} />
        </button>
      </div>
    );
  }

  return (
    <div className="ledger-search">
      <div className="ledger-search-bar">
        <SearchIcon />
        <input
          ref={inputRef}
          type="text"
          className="ledger-search-input"
          placeholder="Search payee or memo…"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              onEscape();
            }
          }}
        />
        <button
          type="button"
          className="ledger-search-clear"
          aria-label="Clear search"
          title="Clear search"
          // Keep focus in the input so the click never blurs (and closes) it.
          onPointerDown={(e) => e.preventDefault()}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            onClear();
            inputRef.current?.focus();
          }}
        >
          ×
        </button>
      </div>
    </div>
  );
};

/**
 * AddButton renders a round button that opens the "Add to Ledger" form. It uses
 * the same "ledger" icon as the ribbon button in the Obsidian sidebar.
 */
const AddButton: React.FC<{ onClick: () => void }> = ({
  onClick,
}): JSX.Element => {
  const ref = React.useRef<HTMLButtonElement | null>(null);

  React.useEffect(() => {
    if (ref.current) {
      setIcon(ref.current, 'ledger');
    }
  }, []);

  return (
    <button
      ref={ref}
      type="button"
      className="ledger-toolbar-add ledger-icon-button mod-cta"
      onClick={onClick}
      title="Add to Ledger"
      aria-label="Add to Ledger"
    />
  );
};

/**
 * TransactionToolbar renders the controls above a transaction list: a round
 * search/filter button on the left and a round "Add to Ledger" button on the
 * right (on both desktop and mobile). Clicking the search button reveals a search bar (searching the Payee
 * and memos) together with the tag filter; it only closes when the query is empty, no tag is
 * selected and the user leaves the field.
 */
export const TransactionToolbar: React.FC<{
  allTags: string[];
  selectedTag: string | null;
  onToggleTag: (tag: string) => void;
  search: string;
  onSearchChange: (value: string) => void;
  onAdd: () => void;
}> = (props): JSX.Element => {
  const [open, setOpen] = React.useState(false);

  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const pointerInside = React.useRef(false);

  // The panel only ever closes when it holds nothing: no query and no tag.
  const isEmpty = props.search === '' && !props.selectedTag;

  const closeIfEmpty = (): void => {
    if (isEmpty) {
      setOpen(false);
    }
  };

  const handleBlur = (e: React.FocusEvent): void => {
    const next = e.relatedTarget as Node | null;
    if (next && rootRef.current?.contains(next)) {
      return;
    }
    // Clicks on non-focusable parts of the toolbar (e.g. tag pills) blur with
    // no relatedTarget; don't treat those as the user leaving.
    if (pointerInside.current) {
      return;
    }
    closeIfEmpty();
  };

  const className = [
    'ledger-tx-toolbar',
    Platform.isMobile ? 'ledger-toolbar-mobile' : '',
    open ? 'ledger-toolbar-search-open' : '',
  ]
    .filter((c) => c)
    .join(' ');

  return (
    <ToolbarStyle
      className={className}
      ref={rootRef}
      onBlur={handleBlur}
      onPointerDownCapture={() => {
        pointerInside.current = true;
      }}
      onPointerUpCapture={() => {
        setTimeout(() => {
          pointerInside.current = false;
        }, 0);
      }}
    >
      <div className="ledger-toolbar-main">
        <SearchControl
          open={open}
          onOpen={() => setOpen(true)}
          onClear={() => props.onSearchChange('')}
          onEscape={() => {
            if (props.search !== '') {
              props.onSearchChange('');
            } else {
              closeIfEmpty();
            }
          }}
          value={props.search}
          onChange={props.onSearchChange}
        />
        {open ? (
          <div className="ledger-toolbar-tags">
            <TagFilter
              allTags={props.allTags}
              selectedTag={props.selectedTag}
              onToggleTag={props.onToggleTag}
            />
          </div>
        ) : null}
      </div>
      <AddButton onClick={props.onAdd} />
    </ToolbarStyle>
  );
};
