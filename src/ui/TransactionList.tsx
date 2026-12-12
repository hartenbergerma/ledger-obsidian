import { LedgerModifier } from '../file-interface';
import {
  EnhancedExpenseLine,
  EnhancedTransaction,
  TransactionCache,
} from '../parser';
import { isRecurringInstance } from '../recurring';
import { ISettings } from '../settings';
import {
  filterByAccount,
  filterByEndDate,
  filterBySearch,
  filterByStartDate,
  filterByTag,
  filterTransactions,
  formatDisplayDate,
  getTotal,
  getTransactionKind,
  getVisibleTransactionTags,
  isFutureTransaction,
  RECURRING_TAG_FILTER,
  sortTransactionsForDisplay,
  TransactionKind,
} from '../transaction-utils';
import { DeleteIcon, EditIcon } from './ActionIcons';
import { ChartSegment } from './chartInteraction';
import { RecurringPill } from './Recurring';
import { TagPill } from './Tag';
import { TransactionToolbar } from './TransactionToolbar';
import { Moment } from 'moment';
import React from 'react';
import {
  Column,
  Row,
  SortByFn,
  useFilters,
  useSortBy,
  useTable,
} from 'react-table';
import styled from 'styled-components';

/**
 * applyTagFilter narrows the transactions to the selected tag. The special
 * recurring filter value matches all transactions generated from a schedule.
 */
const applyTagFilter = (
  txs: EnhancedTransaction[],
  selectedTag: string | null,
): EnhancedTransaction[] => {
  if (!selectedTag) {
    return txs;
  }
  return filterTransactions(
    txs,
    selectedTag === RECURRING_TAG_FILTER
      ? isRecurringInstance
      : filterByTag(selectedTag),
  );
};

/**
 * SegmentBanner shows which chart segment the transaction list is currently
 * filtered to, along with a button to clear the selection and return to the
 * full date range.
 */
const SegmentBannerStyle = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 8px;

  button {
    flex-shrink: 0;
  }
`;

const SegmentBanner: React.FC<{
  segment: ChartSegment;
  onClear: () => void;
}> = ({ segment, onClear }): JSX.Element => (
  <SegmentBannerStyle>
    <span>
      Showing transactions for <strong>{segment.label}</strong>
    </span>
    <button onClick={onClear}>Clear selection</button>
  </SegmentBannerStyle>
);

/**
 * TransactionActions renders the edit and delete buttons for a transaction.
 * The styling of the icons is left to the parent component.
 */
const TransactionActions: React.FC<{
  tx: EnhancedTransaction;
  updater: LedgerModifier;
}> = ({ tx, updater }): JSX.Element => (
  <span className="ledger-row-actions">
    <button
      className="ledger-row-action"
      aria-label="Edit transaction"
      title="Edit"
      onClick={() => {
        updater.openExpenseModal('modify', tx);
      }}
    >
      <EditIcon />
    </button>
    <button
      className="ledger-row-action"
      aria-label="Delete transaction"
      title="Delete"
      onClick={() => updater.promptDeleteTransaction(tx)}
    >
      <DeleteIcon />
    </button>
  </span>
);

/**
 * Subtle kind markers: a tinted total. Future (not yet happened) transactions are greyed out.
 */
const kindColor = (kind: TransactionKind): string =>
  kind === 'income'
    ? 'color-mix(in srgb, var(--color-green, #2e9e5b) 55%, var(--text-normal))'
    : kind === 'expense'
      ? 'color-mix(in srgb, var(--color-red, #d2504b) 55%, var(--text-normal))'
      : 'var(--text-muted)';

const kindLabel = (kind: TransactionKind): string =>
  kind === 'income' ? 'Income' : kind === 'expense' ? 'Expense' : 'Transfer';

const kindStyles = `
  .ledger-kind-income { --kind-color: ${kindColor('income')}; }
  .ledger-kind-expense { --kind-color: ${kindColor('expense')}; }
  .ledger-kind-transfer { --kind-color: ${kindColor('transfer')}; }
  .ledger-tx-total { color: var(--kind-color); white-space: nowrap; }
  .ledger-tx-future { opacity: 0.45; font-style: italic; }
`;

const MobileTxListStyle = styled.div`
  ${kindStyles}

  .mobile-tx-card {
    border: 1px solid var(--background-modifier-border);
    border-radius: 6px;
    padding: 8px 10px;
    margin-bottom: 8px;
  }

  .mobile-tx-body {
    display: flex;
    align-items: stretch;
    gap: 8px;
  }

  /* Left column: payee + tags, then date, then the from ➜ to accounts, each on
     its own line. min-width:0 lets long account names wrap inside the flex row
     instead of overflowing. */
  .mobile-tx-info {
    flex-grow: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .mobile-tx-payee {
    display: flex;
    flex-wrap: wrap;
    /* Vertically center the tag / recurring pills against the payee text. */
    align-items: center;
    gap: 4px;
    font-weight: bold;
    overflow-wrap: anywhere;
  }

  /* Give the payee name a little extra breathing room before the first tag /
     recurring pill (on top of the row gap) so the pills don't crowd the text. */
  .mobile-tx-payee-name {
    margin-right: 4px;
  }

  .mobile-tx-date {
    color: var(--text-muted);
    font-size: 0.85em;
  }

  .mobile-tx-accounts {
    display: flex;
    flex-direction: column;
    color: var(--text-muted);
    font-size: 0.85em;
    overflow-wrap: anywhere;
  }

  /* Right column: total at the top, the action buttons at the bottom, using the
     full height of the (now taller) card. */
  .mobile-tx-side {
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    justify-content: space-between;
    gap: 8px;
  }

  .mobile-tx-total {
    white-space: nowrap;
    color: var(--kind-color);
  }

  .mobile-tx-actions {
    white-space: nowrap;
  }

  .mobile-tx-more {
    width: 100%;
  }
`;

export const MobileTransactionList: React.FC<{
  currencySymbol: string;
  txCache: TransactionCache;
  updater: LedgerModifier;
  selectedAccounts: string[];
  selectedTag: string | null;
  onToggleTag: (tag: string) => void;
  startDate: Moment;
  endDate: Moment;
  settings: ISettings;
  showFuture?: boolean;
  segment?: ChartSegment | null;
  onClearSegment?: () => void;
}> = (props): JSX.Element => {
  // Mobile screens fit fewer entries, so start with a shorter list than the
  // desktop table (which shows 20) and let "Show more" extend it.
  const pageSize = 10;
  const [visibleCount, setVisibleCount] = React.useState(pageSize);
  const [search, setSearch] = React.useState('');

  const start = props.segment ? props.segment.filterStart : props.startDate;
  const end = props.segment ? props.segment.filterEnd : props.endDate;
  // Future transactions are only shown for the unbounded "all time" range.
  const includeFuture = !!props.showFuture && !props.segment;

  const transactions = React.useMemo(() => {
    let filteredTransactions = filterTransactions(
      props.txCache.transactions,
      ...props.selectedAccounts.map((a) => filterByAccount(a)),
    );
    filteredTransactions = filterTransactions(
      filteredTransactions,
      filterByStartDate(start),
    );
    if (!includeFuture) {
      filteredTransactions = filterTransactions(
        filteredTransactions,
        filterByEndDate(end),
      );
    }
    filteredTransactions = applyTagFilter(
      filteredTransactions,
      props.selectedTag,
    );
    filteredTransactions = filterTransactions(
      filteredTransactions,
      filterBySearch(search),
    );

    return sortTransactionsForDisplay(filteredTransactions);
  }, [
    props.txCache,
    props.selectedAccounts,
    props.selectedTag,
    search,
    start,
    end,
    includeFuture,
  ]);

  const banner =
    props.segment && props.onClearSegment ? (
      <SegmentBanner segment={props.segment} onClear={props.onClearSegment} />
    ) : null;

  const toolbar = (
    <TransactionToolbar
      allTags={props.txCache.tags}
      selectedTag={props.selectedTag}
      onToggleTag={props.onToggleTag}
      search={search}
      onSearchChange={setSearch}
      onAdd={() => props.updater.openExpenseModal('new')}
    />
  );

  if (transactions.length === 0) {
    return (
      <MobileTxListStyle>
        {banner}
        {toolbar}
        <p>No transactions for the selected time period.</p>
      </MobileTxListStyle>
    );
  }

  return (
    <MobileTxListStyle>
      {banner}
      {toolbar}
      {transactions.slice(0, visibleCount).map((tx) => (
        <MobileTransactionEntry
          key={`${tx.block.firstLine}-${tx.value.date}-${tx.value.payee}`}
          tx={tx}
          currencySymbol={props.currencySymbol}
          updater={props.updater}
          settings={props.settings}
          onSelectTag={props.onToggleTag}
        />
      ))}
      {transactions.length > visibleCount ? (
        <button
          className="mobile-tx-more"
          onClick={() => setVisibleCount(visibleCount + pageSize)}
        >
          Show more
        </button>
      ) : null}
    </MobileTxListStyle>
  );
};

export const MobileTransactionEntry: React.FC<{
  tx: EnhancedTransaction;
  currencySymbol: string;
  updater: LedgerModifier;
  settings: ISettings;
  onSelectTag?: (tag: string) => void;
}> = (props): JSX.Element => {
  const kind = getTransactionKind(
    props.tx,
    props.settings.incomeAccountsPrefix,
    props.settings.expenseAccountsPrefix,
  );
  const future = isFutureTransaction(props.tx);
  const nonCommentLines = props.tx.value.expenselines.filter(
    (line): line is EnhancedExpenseLine => 'account' in line,
  );
  const from =
    nonCommentLines.length > 0
      ? nonCommentLines[nonCommentLines.length - 1].account
      : '';
  const to =
    nonCommentLines.length === 2 ? nonCommentLines[0].account : 'Multiple';
  const tags = getVisibleTransactionTags(props.tx);

  return (
    <div
      className={`mobile-tx-card ledger-kind-${kind}${
        future ? ' ledger-tx-future' : ''
      }`}
      title={kindLabel(kind)}
    >
      <div className="mobile-tx-body">
        <div className="mobile-tx-info">
          <span className="mobile-tx-payee">
            <span className="mobile-tx-payee-name">{props.tx.value.payee}</span>
            {isRecurringInstance(props.tx) ? (
              <RecurringPill title="Generated from a recurring transaction" />
            ) : null}
            {tags.map((tag) => (
              <TagPill
                key={tag}
                tag={tag}
                onClick={
                  props.onSelectTag ? () => props.onSelectTag?.(tag) : undefined
                }
              />
            ))}
          </span>
          <span className="mobile-tx-date">
            {formatDisplayDate(props.tx.value.date)}
          </span>
          <span className="mobile-tx-accounts">
            <span className="mobile-tx-from">{from} ➜</span>
            <span className="mobile-tx-to">{to}</span>
          </span>
        </div>
        <div className="mobile-tx-side">
          <span className="mobile-tx-total">
            {getTotal(props.tx, props.currencySymbol)}
          </span>
          <span className="mobile-tx-actions">
            <TransactionActions tx={props.tx} updater={props.updater} />
          </span>
        </div>
      </div>
    </div>
  );
};

const TableStyles = styled.div`
  padding-right: 1rem;
  ${kindStyles}

  table {
    width: 100%;
    border-spacing: 0;
    border: 1px solid var(--background-modifier-border);

    tr {
      :last-child {
        td {
          border-bottom: 0;
        }
      }
      :hover {
        background: var(--background-secondary);
      }
    }

    th {
      text-align: left;
      background: var(--background-primary-alt);
    }

    th,
    td {
      margin: 0;
      padding: 0.5rem;
      border-bottom: 1px solid var(--background-modifier-border);
    }
  }

  /* The edit/delete action buttons live in the last column. Their appearance is
   * shared with the recurring transactions list via global styles. */
  td:last-child {
    white-space: nowrap;
  }

  .ledger-tx-more {
    width: 100%;
    margin-top: 8px;
  }

  .ledger-tx-payee-cell {
    display: inline-flex;
    flex-wrap: wrap;
    /* Vertically center the tag pill against the payee text. */
    align-items: center;
  }

  .ledger-tx-payee-name {
    margin-right: 8px;
  }
`;

interface TableRow {
  date: string;
  payee: string;
  tags: string[];
  recurring: boolean;
  total: string;
  kind: TransactionKind;
  future: boolean;
  from: string;
  to: string | JSX.Element;
  actions: JSX.Element;
}

const buildTableRows = (
  transactions: EnhancedTransaction[],
  currencySymbol: string,
  updater: LedgerModifier,
  settings: ISettings,
): TableRow[] => {
  const makeActions = (tx: EnhancedTransaction): JSX.Element => (
    <TransactionActions tx={tx} updater={updater} />
  );

  const tableRows = sortTransactionsForDisplay(transactions).map(
    (tx: EnhancedTransaction): TableRow => {
      const kind = getTransactionKind(
        tx,
        settings.incomeAccountsPrefix,
        settings.expenseAccountsPrefix,
      );
      const nonCommentLines = tx.value.expenselines.filter(
        (line): line is EnhancedExpenseLine => 'account' in line,
      );

      if (nonCommentLines.length < 2) {
        // This should not make it past the parser, but this is necessary for type checking.
        throw new Error(
          'Unexpected transaction with fewer than two account lines',
        );
      }

      if (nonCommentLines.length === 2) {
        // If there are only two lines, then this is a simple 'from->to' transaction
        return {
          date: formatDisplayDate(tx.value.date),
          payee: tx.value.payee,
          tags: getVisibleTransactionTags(tx),
          recurring: isRecurringInstance(tx),
          total: getTotal(tx, currencySymbol),
          kind,
          future: isFutureTransaction(tx),
          from: nonCommentLines[1].account,
          to: nonCommentLines[0].account,
          actions: makeActions(tx),
        };
      }
      // Otherwise, there are multiple 'to' lines to consider
      return {
        date: formatDisplayDate(tx.value.date),
        payee: tx.value.payee,
        tags: getVisibleTransactionTags(tx),
        recurring: isRecurringInstance(tx),
        total: getTotal(tx, currencySymbol),
        kind,
        future: isFutureTransaction(tx),
        from: nonCommentLines[nonCommentLines.length - 1].account,
        to: <i>Multiple</i>,
        actions: makeActions(tx),
      };
    },
  );

  return tableRows;
};

// TODO: Clicking in a transaction should open it in the transaction modal and allow editing.

export const RecentTransactionList: React.FC<{
  currencySymbol: string;
  txCache: TransactionCache;
  updater: LedgerModifier;
  selectedTag: string | null;
  onToggleTag: (tag: string) => void;
  startDate: Moment;
  endDate: Moment;
  settings: ISettings;
  showFuture?: boolean;
  segment?: ChartSegment | null;
  onClearSegment?: () => void;
}> = (props): JSX.Element => {
  const [search, setSearch] = React.useState('');
  const start = props.segment ? props.segment.filterStart : props.startDate;
  const end = props.segment ? props.segment.filterEnd : props.endDate;
  // Future transactions are only shown for the unbounded "all time" range.
  const includeFuture = !!props.showFuture && !props.segment;
  const data = React.useMemo(() => {
    let filteredTransactions = filterTransactions(
      props.txCache.transactions,
      filterByStartDate(start),
    );
    if (!includeFuture) {
      filteredTransactions = filterTransactions(
        filteredTransactions,
        filterByEndDate(end),
      );
    }
    filteredTransactions = applyTagFilter(
      filteredTransactions,
      props.selectedTag,
    );
    filteredTransactions = filterTransactions(
      filteredTransactions,
      filterBySearch(search),
    );
    return buildTableRows(
      filteredTransactions,
      props.currencySymbol,
      props.updater,
      props.settings,
    );
  }, [
    props.txCache,
    props.selectedTag,
    search,
    start,
    end,
    props.segment,
    includeFuture,
  ]);
  return (
    <>
      <h2>Transactions</h2>
      {props.segment && props.onClearSegment ? (
        <SegmentBanner segment={props.segment} onClear={props.onClearSegment} />
      ) : null}
      <TransactionToolbar
        allTags={props.txCache.tags}
        selectedTag={props.selectedTag}
        onToggleTag={props.onToggleTag}
        search={search}
        onSearchChange={setSearch}
        onAdd={() => props.updater.openExpenseModal('new')}
      />
      <TransactionTable data={data} onSelectTag={props.onToggleTag} />
    </>
  );
};

export const TransactionList: React.FC<{
  currencySymbol: string;
  txCache: TransactionCache;
  updater: LedgerModifier;
  selectedAccounts: string[];
  setSelectedAccount: (accountName: string) => void;
  selectedTag: string | null;
  onToggleTag: (tag: string) => void;
  startDate: Moment;
  endDate: Moment;
  settings: ISettings;
  showFuture?: boolean;
  segment?: ChartSegment | null;
  onClearSegment?: () => void;
}> = (props): JSX.Element => {
  const [search, setSearch] = React.useState('');
  const start = props.segment ? props.segment.filterStart : props.startDate;
  const end = props.segment ? props.segment.filterEnd : props.endDate;
  // Future transactions are only shown for the unbounded "all time" range.
  const includeFuture = !!props.showFuture && !props.segment;
  const data = React.useMemo(() => {
    // Filters are applied sequentially when they need to be and-ed together.
    // This might not be the most efficient solution...
    let filteredTransactions = filterTransactions(
      props.txCache.transactions,
      ...props.selectedAccounts.map((a) => filterByAccount(a)),
    );
    filteredTransactions = filterTransactions(
      filteredTransactions,
      filterByStartDate(start),
    );
    if (!includeFuture) {
      filteredTransactions = filterTransactions(
        filteredTransactions,
        filterByEndDate(end),
      );
    }
    filteredTransactions = applyTagFilter(
      filteredTransactions,
      props.selectedTag,
    );
    filteredTransactions = filterTransactions(
      filteredTransactions,
      filterBySearch(search),
    );
    return buildTableRows(
      filteredTransactions,
      props.currencySymbol,
      props.updater,
      props.settings,
    );
  }, [
    props.txCache,
    props.selectedAccounts,
    props.selectedTag,
    search,
    start,
    end,
    includeFuture,
  ]);

  return (
    <>
      {props.segment && props.onClearSegment ? (
        <SegmentBanner segment={props.segment} onClear={props.onClearSegment} />
      ) : null}
      <TransactionToolbar
        allTags={props.txCache.tags}
        selectedTag={props.selectedTag}
        onToggleTag={props.onToggleTag}
        search={search}
        onSearchChange={setSearch}
        onAdd={() => props.updater.openExpenseModal('new')}
      />
      <TransactionTable data={data} onSelectTag={props.onToggleTag} />
    </>
  );
};

const PayeeCell: React.FC<{
  row: TableRow;
  onSelectTag?: (tag: string) => void;
}> = ({ row, onSelectTag }): JSX.Element => (
  <span className="ledger-tx-payee-cell">
    <span className="ledger-tx-payee-name">{row.payee}</span>
    {row.recurring ? (
      <RecurringPill title="Generated from a recurring transaction" />
    ) : null}
    {row.tags.map((tag) => (
      <TagPill
        key={tag}
        tag={tag}
        onClick={onSelectTag ? () => onSelectTag(tag) : undefined}
      />
    ))}
  </span>
);

const TransactionTable: React.FC<{
  data: TableRow[];
  onSelectTag?: (tag: string) => void;
}> = ({ data, onSelectTag }): JSX.Element => {
  const pageSize = 20;
  const [visibleCount, setVisibleCount] = React.useState(pageSize);

  // Reset back to the first page whenever the underlying data changes (e.g. a
  // different date range or chart segment is selected).
  React.useEffect(() => {
    setVisibleCount(pageSize);
  }, [data]);

  const columns = React.useMemo<Column[]>(
    () => [
      {
        Header: 'Date',
        accessor: 'date',
      },
      {
        Header: 'Payee',
        accessor: 'payee',
        // Sorting still uses the plain payee string, but the cell also renders
        // the transaction's tag(s) next to the payee name.
        Cell: ({ row }: { row: { original: TableRow } }) => (
          <PayeeCell row={row.original} onSelectTag={onSelectTag} />
        ),
      },
      {
        Header: 'Total',
        accessor: 'total',
        Cell: ({ row }: { row: { original: TableRow } }) => (
          <span
            className="ledger-tx-total"
            title={kindLabel(row.original.kind)}
          >
            {row.original.total}
          </span>
        ),
      },
      {
        Header: 'From Account',
        accessor: 'from',
      },
      {
        Header: 'To Account',
        accessor: 'to',
      },
      {
        Header: '',
        accessor: 'actions',
      },
    ],
    [onSelectTag],
  );
  // Break ties on the original row order (the order buildTableRows already
  // produced — newest date first, most recently added first within a day)
  // regardless of sort direction. react-table's default reverses ties for
  // descending sorts, which would undo that ordering; keeping a stable
  // forward-index tie-break preserves it whether the user sorts up or down.
  const orderByFn = React.useCallback(
    (rows: Row<any>[], sortFns: SortByFn<any>[], dirs: boolean[]): Row<any>[] =>
      [...rows].sort((rowA, rowB) => {
        for (let i = 0; i < sortFns.length; i++) {
          // react-table invokes these wrapped sort functions with just the two
          // rows (the column id and direction are already baked in).
          const result = (sortFns[i] as (a: Row<any>, b: Row<any>) => number)(
            rowA,
            rowB,
          );
          if (result !== 0) {
            // A direction of `false` means descending, in which case react-table
            // negates the comparator result.
            return dirs[i] ? result : -result;
          }
        }
        return rowA.index - rowB.index;
      }),
    [],
  );

  const tableInstance = useTable(
    { columns, data, orderByFn },
    useFilters,
    useSortBy,
  );

  const { getTableProps, getTableBodyProps, headerGroups, rows, prepareRow } =
    tableInstance;

  if (data.length === 0) {
    // TODO: Style and center this
    return <p>No transactions for the selected time period.</p>;
  }

  return (
    <TableStyles>
      <table {...getTableProps()}>
        <thead>
          {headerGroups.map((headerGroup) => (
            <tr {...headerGroup.getHeaderGroupProps()}>
              {headerGroup.headers.map((column) => (
                <th {...column.getHeaderProps(column.getSortByToggleProps())}>
                  {column.render('Header')}
                  <span>
                    {column.isSorted ? (column.isSortedDesc ? ' ↑' : ' ↓') : ''}
                  </span>
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody {...getTableBodyProps()}>
          {rows.slice(0, visibleCount).map((row) => {
            prepareRow(row);
            return (
              <tr
                {...row.getRowProps({
                  className: `ledger-kind-${(row.original as TableRow).kind}${
                    (row.original as TableRow).future ? ' ledger-tx-future' : ''
                  }`,
                })}
              >
                {row.cells.map((cell) => (
                  <td {...cell.getCellProps()}>{cell.render('Cell')}</td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      {rows.length > visibleCount ? (
        <button
          className="ledger-tx-more"
          onClick={() => setVisibleCount(visibleCount + pageSize)}
        >
          Load more
        </button>
      ) : null}
    </TableStyles>
  );
};
