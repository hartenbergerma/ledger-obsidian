import { LedgerModifier } from '../file-interface';
import { roundCents } from '../generic-utils';
import { Operation } from '../modals';
import {
  EnhancedExpenseLine,
  EnhancedTransaction,
  TransactionCache,
} from '../parser';
import {
  firstOccurrenceOnOrAfter,
  makeRecurId,
  nextNominalDate,
  RecurringTransaction,
  SchedulePattern,
  schedulePatternChanged,
} from '../recurring';
import {
  formatComment,
  formatTransaction,
  getAccountsForPayee,
  getMemoFromComment,
  getTotalAsNum,
  getTransactionKind,
  getTransactionLink,
  getTransactionTags,
  isRecurringTag,
  recurringInstanceId,
  recurringTagFor,
} from '../transaction-utils';
import { CurrencyInputFormik } from './CurrencyInput';
import { LinkFormValue, LinkSelect } from './Link';
import {
  defaultRecurringValue,
  RecurringFormValue,
  RecurringSelect,
} from './Recurring';
import { TagSelect } from './Tag';
import { TextSuggest } from './TextSuggest';
import {
  ErrorMessage,
  Field,
  FieldArray,
  FieldProps,
  Form,
  Formik,
  FormikProps,
} from 'formik';
import { union } from 'lodash';
import { err, ok, Result } from 'neverthrow';
import React from 'react';
import styled from 'styled-components';

const ButtonGroupStyle = styled.div`
  display: flex;

  .button {
    background: var(--background-secondary-alt);
    color: var(--text-normal);
    cursor: pointer;
    text-align: center;
    margin-left: 0;
    margin-right: 0;
    flex-grow: 1;
    flex-basis: 1;
    /* A little taller and larger so the type selector is easy to tap. */
    padding: 10px 0;
    font-size: 1.05em;
  }

  .button:first-child {
    border-radius: 4px 0 0 4px;
  }

  .button:last-child {
    border-radius: 0 4px 4px 0;
  }

  .button:only-child {
    border-radius: 4px;
  }

  .selected {
    background: var(--interactive-accent) !important;
    color: var(--text-on-accent);
  }
`;

const ButtonGroup: React.FC<
  {
    options: [string, string][];
  } & FieldProps<string, Values>
> = (props): JSX.Element => (
  <ButtonGroupStyle>
    {props.options.map((option) => (
      <div
        key={option[0]}
        className={
          (props.field.value === option[0] ? 'selected ' : '') + 'button'
        }
        onClick={() => {
          props.form.setFieldValue(props.field.name, option[0]);
        }}
      >
        {option[1]}
      </div>
    ))}
  </ButtonGroupStyle>
);

/**
 * calcPlaceholderExpenseLineAmount determines the amount that must be assigned
 * to each expense line that does not yet have a value in order for the sum of
 * the expense lines to balance.
 */
const calcPlaceholderExpenseLineAmount = (
  values: Values,
): Result<string, string> => {
  const linesExceptLast = values.lines.slice(0, -1);
  const numEmptyLines = linesExceptLast.filter(
    (line) => line.amount === '',
  ).length;
  const unassignedTotal = roundCents(
    linesExceptLast.reduce(
      (amount, line) =>
        line.amount === '' ? amount : amount - parseFloat(line.amount),
      parseFloat(values.total),
    ),
  );
  if (numEmptyLines === 0 && unassignedTotal !== 0) {
    return err(
      'All expense lines assigned, however amounts do not balance to 0',
    );
  }
  return ok((unassignedTotal / numEmptyLines).toFixed(2));
};

const ExpenseLineStyle = styled.div`
  .arrow {
    width: 0;
    height: 0;
    border-top: 8px solid transparent;
    border-bottom: 8px solid transparent;
    border-left: 10px solid var(--text-muted);
    margin-right: 8px;

    flex-shrink: 1;
    cursor: pointer;
  }

  .arrow.rotateDown {
    transform: rotate(90deg);
  }

  .arrowPlaceholder {
    padding-left: 23px;
    flex-shrink: 1;
  }

  .removeLine {
    flex-shrink: 1;
    margin: 7px 7px 4px 1px;
    fill: var(--text-muted);
    cursor: pointer;
  }

  .currencyInput {
    /* Keep the amount field only as wide as needed for the amount so the
     * account name has room, especially on narrow (mobile) screens. */
    flex: none;
    width: 7em;
  }

  .drawer {
    display: none;
  }

  .drawer.expanded {
    display: flex;
  }
`;

const ExpenseLine: React.FC<{
  i: number;
  line: Line;
  formik: FormikProps<Values>;
  remove: (index: number) => undefined;
  txCache: TransactionCache;
  currencySymbol: string;
}> = ({ i, formik, ...props }): JSX.Element => {
  const lines = formik.values.lines;
  const lastI = lines.length - 1;

  // A "split" line is any line added between the first and last lines (e.g. via
  // the "Add Split" button). These support more complicated transactions, so
  // any type of account may be entered.
  const isSplit = i !== 0 && i !== lastI;

  const getAccountName = (): string => {
    if (isSplit) {
      return 'Split';
    }
    switch (formik.values.txType) {
      case 'expense':
        return i !== lastI ? 'Expense' : 'Asset';
      case 'income':
        return i !== lastI ? 'Asset' : 'Income';
      case 'transfer':
        return i !== lastI ? 'To' : 'From';
    }
    return '';
  };

  const assetsAndLiabilities = union(
    props.txCache.assetAccounts,
    props.txCache.liabilityAccounts,
  );
  // Liabilities are suggested alongside expense and income accounts so that,
  // for example, paying down a credit card or recording a refund can be entered
  // directly into the expense/income field.
  const expensesAndLiabilities = union(
    props.txCache.expenseAccounts,
    props.txCache.liabilityAccounts,
  );
  const incomeAndLiabilities = union(
    props.txCache.incomeAccounts,
    props.txCache.liabilityAccounts,
  );

  // If no accounts could be categorized (e.g. account types are not declared
  // in the ledger file and the account prefixes in the plugin settings do not
  // match), fall back to suggesting all accounts rather than none.
  const orAllAccounts = (accounts: string[]): string[] =>
    accounts.length > 0 ? accounts : props.txCache.accounts;

  const getSuggestions = (): string[] => {
    if (isSplit) {
      // Split lines may be any type of account.
      return props.txCache.accounts;
    }
    switch (formik.values.txType) {
      case 'expense':
        return orAllAccounts(
          i !== lastI ? expensesAndLiabilities : assetsAndLiabilities,
        );
      case 'income':
        return orAllAccounts(
          i !== lastI ? assetsAndLiabilities : incomeAndLiabilities,
        );
      case 'transfer':
        return orAllAccounts(assetsAndLiabilities);
    }
    return props.txCache.accounts;
  };

  const [expanded, setExpanded] = React.useState(false);

  return (
    <ExpenseLineStyle>
      <Margin className="flexRow">
        <div
          className={'arrow' + (expanded ? ' rotateDown' : '')}
          onClick={() => setExpanded(!expanded)}
        />
        <Field
          className="flexGrow"
          component={TextSuggest}
          name={`lines.${i}.account`}
          placeholder={getAccountName() + ' Account'}
          suggestions={getSuggestions()}
        />
        {i + 1 !== lines.length ? (
          <Field
            className="currencyInput"
            component={CurrencyInputFormik}
            placeholder={calcPlaceholderExpenseLineAmount(
              formik.values,
            ).unwrapOr('Error')}
            currencySymbol={props.currencySymbol}
            name={`lines.${i}.amount`}
          />
        ) : (
          <Field
            className="currencyInput"
            component={CurrencyInputFormik}
            currencySymbol={props.currencySymbol}
            name={`lines.${i}.amount`}
            disabled={i + 1 === lines.length}
          />
        )}
      </Margin>
      <div className={'drawer' + (expanded ? ' expanded' : '')}>
        {i !== 0 && i !== lines.length - 1 ? (
          <svg
            className="removeLine"
            onClick={() => props.remove(i)}
            width="16"
            height="16"
            version="1.1"
            viewBox="0 0 28 28"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path d="m6.6465 5.2324-1.4141 1.4141 7.3535 7.3535-7.3535 7.3535 1.4141 1.4141 7.3535-7.3535 7.3535 7.3535 1.4141-1.4141-7.3535-7.3535 7.3535-7.3535-1.4141-1.4141-7.3535 7.3535-7.3535-7.3535z" />
          </svg>
        ) : (
          <div className="arrowPlaceholder" />
        )}
        <Field
          className="flexGrow"
          type="text"
          name={`lines.${i}.comment`}
          placeholder="Memo"
        />
      </div>
    </ExpenseLineStyle>
  );
};

const SwapButtonStyle = styled.div`
  display: flex;
  justify-content: center;
  /* Pull the button up so it straddles the gap between the two account boxes
     and overlaps their edges. The negative margins offset the button's height
     so it does not add to the spacing between the boxes (the original, smaller
     button used -9px). It sits above the boxes via z-index. */
  margin: -20px 0;
  position: relative;
  z-index: 1;

  .swapButton {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    cursor: pointer;
    color: var(--text-muted);
    /* A solid circular frame so the badge reads clearly where it overlaps the
       account boxes. */
    background: var(--background-secondary);
    border: 3px solid var(--background-modifier-border);
  }

  /* Hover only where there is a real pointer: on touch screens :hover
     sticks to the last tapped element. */
  @media (hover: hover) {
    .swapButton:hover {
      background: var(--background-secondary);
      color: var(--text-normal);
    }
  }
`;

/**
 * SwapAccounts renders a small up/down arrow button used to swap the two
 * accounts of a simple (two line) transaction, e.g. to flip which account is
 * the expense and which is the asset.
 */
const SwapAccounts: React.FC<{ onClick: () => void }> = ({
  onClick,
}): JSX.Element => (
  <SwapButtonStyle>
    <div className="swapButton" onClick={onClick} title="Swap accounts">
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M8 20 V4 M5 7 L8 4 L11 7" />
        <path d="M16 4 V20 M13 17 L16 20 L19 17" />
      </svg>
    </div>
  </SwapButtonStyle>
);

const Margin = styled.div`
  margin: 8px;
`;

const FormStyles = styled.div`
  .flexRow {
    display: flex;
    align-items: center;
  }

  .flexGrow {
    flex-grow: 1;
    /* Not sure why this needs to be a percentage */
    flex-basis: 40%;
  }

  .flexShrink {
    flex-shrink: 1;
  }

  /* The date only needs enough room for the date itself, not half the row. */
  .dateField {
    flex: 0 0 auto;
  }

  .dateField input {
    width: auto;
    max-width: 100%;
  }

  .splitButtons {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    /* Give the buttons a bit of room below the account fields. */
    margin: 16px 8px 8px;
  }

  /* Space the Back and Submit buttons apart so they are not flush together. */
  .formButtons {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }

  /* Delete sits apart from the navigation buttons, on the far right. */
  .ledger-form-delete {
    margin-left: auto;
  }

  /* A required field that is missing a value shows a "!" to its left rather
   * than error text below it, so the layout does not shift vertically. */
  .ledger-required-field {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .ledger-required-field > *:last-child {
    flex: 1 1 auto;
    min-width: 0;
  }

  .ledger-required-marker {
    flex-shrink: 0;
    color: var(--text-error);
    font-weight: bold;
    font-size: 1.2em;
    line-height: 1;
    cursor: default;
  }

  input {
    width: 100%;
  }
`;

/**
 * RequiredField wraps a form field and, when an error is present, shows a "!"
 * marker to the left of the field instead of error text below it. This keeps
 * the form from shifting vertically when validation fails.
 */
const RequiredField: React.FC<{ error?: string }> = ({
  error,
  children,
}): JSX.Element => (
  <div className="ledger-required-field">
    {error ? (
      <span className="ledger-required-marker" title={error} aria-label={error}>
        !
      </span>
    ) : null}
    {children}
  </div>
);

/**
 * Line is analagous to EnhancedExpenseLine, however the types are slightly
 * different to facilitate with use in the form.
 */
interface Line {
  id: number;
  account: string;
  amount: string;
  comment: string;
  reconcile: '' | '*' | '!';
  currency?: string;
}

const lineToEnhancedExpenseLine = (line: Line): EnhancedExpenseLine => ({
  account: line.account,
  dealiasedAccount: line.account,
  amount: parseFloat(line.amount),
  reconcile: line.reconcile,
  comment: line.comment || undefined,
  currency: line.currency,
});

export interface Values {
  payee: string;
  txType: string;
  date: string;
  total: string;
  lines: Line[];

  /**
   * tag is the (single) tag applied to this transaction, without the leading
   * `#`. An empty string means the transaction is untagged.
   */
  tag: string;

  /**
   * recurring holds the recurrence configuration. When `recurring.enabled` is
   * true the form saves a recurring transaction instead of a one-off one.
   */
  recurring: RecurringFormValue;

  /** link is the file (e.g. a receipt) linked to the transaction. */
  link: LinkFormValue;
}

interface ValueErrors {
  payee?: string;
  date?: string;
  total?: string;
  lines?: string;
}

/** DirtyReporter passes the form's unsaved-changes state up to the modal. */
const DirtyReporter: React.FC<{
  dirty: boolean;
  onChange?: (dirty: boolean) => void;
}> = ({ dirty, onChange }): null => {
  React.useEffect(() => {
    onChange?.(dirty);
  }, [dirty, onChange]);
  return null;
};

export const EditTransaction: React.FC<{
  currencySymbol: string;
  initialState: EnhancedTransaction;
  initialRecurring?: RecurringTransaction;
  operation: Operation;
  updater: LedgerModifier;
  txCache: TransactionCache;
  incomeAccountsPrefix: string;
  expenseAccountsPrefix: string;
  // Told whenever the form gains or loses unsaved changes.
  onDirtyChange?: (dirty: boolean) => void;
  close: () => void;
}> = (props): JSX.Element => {
  // When editing an existing recurring transaction the form is pre-filled from
  // it rather than from a regular transaction.
  const recurringEdit = props.initialRecurring;
  const isNew = props.operation === 'new' && !recurringEdit;

  // When editing a transaction that was generated from a schedule, look up that
  // schedule so its settings can be edited from the same form (and so saving
  // updates the schedule in place rather than creating a duplicate).
  const instanceScheduleId = !recurringEdit
    ? recurringInstanceId(props.initialState)
    : undefined;
  const linkedRecurring = instanceScheduleId
    ? props.txCache.recurringTransactions.find(
        (rt) => rt.id === instanceScheduleId,
      )
    : undefined;

  // The schedule that pre-fills the recurrence controls: either one opened
  // directly from the recurring list, or the one linked to the instance being
  // edited.
  const recurringSource = recurringEdit ?? linkedRecurring;

  // The recurring marker tag that links an in-place transaction to its
  // schedule. Reuse the linked schedule's id when there is one, otherwise mint a
  // new id so a brand new schedule and the transaction tag agree. Held in a ref
  // so it stays stable across renders.
  const recurIdRef = React.useRef<string>(
    recurringSource?.id ?? instanceScheduleId ?? makeRecurId(),
  );

  // Recurring marker tags already on the transaction, preserved when the form is
  // saved without recurrence enabled so an instance does not silently lose its
  // marker.
  const preservedRecurringTags = getTransactionTags(props.initialState).filter(
    isRecurringTag,
  );
  // The file the transaction linked to when the form opened.
  const oldLink =
    props.operation === 'modify' && !recurringEdit
      ? getTransactionLink(props.initialState)
      : undefined;
  const [page, setPage] = React.useState(1);

  // Editing an existing transaction or schedule offers a Delete button (the
  // lists themselves have no delete buttons). The user confirms first; the form
  // only closes once the deletion is confirmed.
  const canDelete =
    props.operation === 'modify' &&
    (!!recurringEdit || props.initialState.block.firstLine >= 0);
  const deleteButton = canDelete ? (
    <button
      type="button"
      className="mod-warning ledger-form-delete"
      onClick={() => {
        if (recurringEdit) {
          props.updater.promptDeleteRecurring(recurringEdit, props.close);
        } else {
          props.updater.promptDeleteTransaction(
            props.initialState,
            props.close,
          );
        }
      }}
    >
      Delete
    </button>
  ) : null;

  // When editing a recurring transaction, present it to the rest of the form as
  // if it were a regular transaction so the existing pre-fill logic applies.
  const effectiveInitial: EnhancedTransaction = recurringEdit
    ? {
        type: 'tx',
        blockLine: -1,
        block: { firstLine: -1, lastLine: -1, block: '' },
        value: {
          date: recurringEdit.nextDate,
          payee: recurringEdit.payee,
          comment: recurringEdit.comment,
          expenselines: recurringEdit.expenselines,
        },
      }
    : props.initialState;

  // Tracks the payee that the account fields were last auto-filled for, so that
  // simply re-focusing the payee field does not clobber edits the user has
  // made. It is initialized to the starting payee so that opening an existing
  // transaction does not immediately overwrite its accounts.
  const lastAutofilledPayee = React.useRef<string>(
    isNew ? '' : effectiveInitial.value.payee,
  );

  /**
   * applyPayeeAccountDefaults pre-fills the account fields based on the accounts
   * most recently used with the provided payee. Only applies to new
   * transactions and only when the payee actually changes.
   */
  const applyPayeeAccountDefaults = (
    formik: FormikProps<Values>,
    payee: string,
  ): void => {
    if (!isNew || payee === '' || payee === lastAutofilledPayee.current) {
      return;
    }
    lastAutofilledPayee.current = payee;

    const accounts = getAccountsForPayee(props.txCache.transactions, payee);
    if (accounts.length === 0) {
      return;
    }

    // Always keep at least two lines, and create extra lines if the payee was
    // previously used with more than two accounts.
    const count = Math.max(accounts.length, 2);
    const newLines: Line[] = Array.from(
      { length: count },
      (_unused, idx): Line => ({
        id: idx,
        account: accounts[idx] || '',
        amount: '',
        comment: '',
        reconcile: '',
      }),
    );
    formik.setFieldValue('lines', newLines);
  };

  const initialValues: Values = {
    payee: isNew ? '' : effectiveInitial.value.payee,
    // An existing transaction opens with its type (as shown by the list's
    // color coding) selected.
    txType: isNew
      ? 'expense'
      : getTransactionKind(
          effectiveInitial,
          props.incomeAccountsPrefix,
          props.expenseAccountsPrefix,
        ),
    date: isNew
      ? window.moment().format('YYYY-MM-DD')
      : window.moment(effectiveInitial.value.date).format('YYYY-MM-DD'),
    total: isNew ? '' : getTotalAsNum(effectiveInitial).toFixed(2),
    tag: isNew
      ? ''
      : getTransactionTags(effectiveInitial).filter(
          (t) => !isRecurringTag(t),
        )[0] || '',
    recurring: recurringSource
      ? {
          enabled: true,
          intervalCount: recurringSource.intervalCount,
          unit: recurringSource.unit,
          weekday: recurringSource.weekday ?? 1,
          dayOfMonth: recurringSource.dayOfMonth ?? 1,
          adjustToWorkday: recurringSource.adjustToWorkday,
        }
      : defaultRecurringValue,
    // A clone does not copy the original's linked file.
    link: {
      path:
        props.operation === 'modify'
          ? (getTransactionLink(effectiveInitial) ?? '')
          : '',
    },
    lines: isNew
      ? [
          {
            id: 0,
            account: '',
            amount: '',
            comment: '',
            reconcile: '',
          },
          {
            id: 1,
            account: '',
            amount: '',
            comment: '',
            reconcile: '',
          },
        ]
      : effectiveInitial.value.expenselines
          .filter((line): line is EnhancedExpenseLine => 'account' in line)
          .map((line, i): Line => ({
            id: i,
            account: line.account,
            amount: line.amount.toFixed(2),
            comment: line.comment || '',
            reconcile: line.reconcile,
            currency: line.currency,
          })),
  };

  // New transfers get a generated payee ("From to To"), so they have no payee
  // field. An existing transaction keeps its payee field (and payee) even when
  // it is a transfer, so editing never overwrites a payee the user chose.
  const showPayee = (txType: string): boolean =>
    txType !== 'transfer' || !isNew;

  return (
    <FormStyles>
      <h2>{recurringEdit ? 'Edit Recurring Transaction' : 'Add to Ledger'}</h2>

      <Formik
        initialValues={initialValues}
        validateOnChange={false}
        validate={(values) => {
          const errors: ValueErrors = {};

          if (values.date === '') {
            errors.date = 'Required';
          }
          if (values.total === '') {
            errors.total = 'Required';
          } else if (Number.isNaN(parseFloat(values.total))) {
            errors.total = 'Total must be a number';
          }
          if (showPayee(values.txType) && values.payee === '') {
            errors.payee = 'Required';
          }

          if (values.lines.some((line) => line.account === '')) {
            errors.lines = 'All expense lines must specify an account';
          }

          if (values.lines.filter((line) => line.amount === '').length === 0) {
            // Validate that the amounts all add to zero
            const sum = roundCents(
              values.lines.reduce(
                (acc, line) => parseFloat(line.amount) + acc,
                0,
              ),
            );
            if (sum !== 0) {
              errors.lines = `Amounts add up to $${sum.toFixed(
                2,
              )} but must add up to $0`;
            }
          }

          return errors;
        }}
        onSubmit={async (values) => {
          if (values.lines.filter((line) => line.amount === '').length > 0) {
            // Fill missing values in the expense lines
            calcPlaceholderExpenseLineAmount(values).map((amount) => {
              values.lines.forEach((line) => {
                if (line.amount === '') {
                  line.amount = amount;
                }
              });
            });
          }

          let localPayee = values.payee;
          if (values.txType === 'transfer' && !showPayee(values.txType)) {
            const accountNames = values.lines.map((line) =>
              line.account.split(':').last(),
            );
            const to = accountNames.slice(0, -1).join(' and ');
            const from = accountNames.last();
            localPayee = `${from} to ${to}`;
          }

          // A file picked from the device is only written to the vault now, so
          // cancelling the form never leaves an orphaned attachment behind.
          const link = values.link.pendingFile
            ? await props.updater.saveAttachment(
                values.link.pendingFile,
                values.date,
                localPayee,
              )
            : values.link.path;

          // Once saved, offer to trash the previously linked file if the link
          // was removed or replaced (and nothing else links to it).
          const done = (): void => {
            props.close();
            if (oldLink && oldLink !== link) {
              props.updater.promptTrashUnusedLink(oldLink, props.initialState);
            }
          };

          const memo = getMemoFromComment(effectiveInitial.value.comment);
          const userTags = values.tag ? [values.tag] : [];

          const expenselines = values.lines.map((line) =>
            lineToEnhancedExpenseLine(line),
          );

          // When the recurrence toggle is on, save a recurring transaction.
          if (values.recurring.enabled) {
            const period: SchedulePattern = {
              intervalCount: values.recurring.intervalCount,
              unit: values.recurring.unit,
              weekday:
                values.recurring.unit === 'week'
                  ? values.recurring.weekday
                  : undefined,
              dayOfMonth:
                values.recurring.unit === 'month'
                  ? values.recurring.dayOfMonth
                  : undefined,
            };
            const recurId = recurIdRef.current;

            // Whether the recurrence pattern differs from the schedule this form
            // started from (used to decide if the next date must be recomputed).
            const patternChanged = recurringSource
              ? schedulePatternChanged(recurringSource, period)
              : true;

            // --- Editing a schedule directly from the recurring table. ---
            // Changing the schedule itself moves the next occurrence onto the new
            // anchor; editing only the date field keeps it as an explicit one-off
            // override.
            if (recurringEdit) {
              const nextDate = patternChanged
                ? firstOccurrenceOnOrAfter(values.date, period)
                : values.date;
              const rt: RecurringTransaction = {
                id: recurId,
                ...period,
                nextDate,
                endDate: recurringEdit.endDate,
                adjustToWorkday: values.recurring.adjustToWorkday,
                payee: localPayee,
                comment: formatComment(memo, userTags),
                expenselines,
                block: recurringEdit.block,
              };
              props.updater.saveRecurring(rt).then(done);
              return;
            }

            // The in-place transaction keeps (or gains) the recurring marker tag
            // that links it to its schedule. The same string is written for both
            // remaining modify cases below.
            const markerComment = formatComment(
              memo,
              [...userTags, recurringTagFor(recurId)],
              link,
            );
            const inPlaceTx: EnhancedTransaction = {
              ...props.initialState,
              value: {
                ...props.initialState.value,
                payee: localPayee,
                date: values.date,
                expenselines,
                comment: markerComment,
              },
            };
            const txStr = formatTransaction(inPlaceTx, props.currencySymbol);

            // --- Editing a transaction that is already an instance of a
            // schedule. --- Edits to the transaction stay on that transaction
            // only. The schedule is left untouched unless its recurrence pattern
            // was changed here, in which case only the pattern (and resulting
            // next date) are updated — never the schedule's own payee, amounts
            // or memo.
            if (props.operation === 'modify' && linkedRecurring) {
              if (patternChanged) {
                const updatedSchedule: RecurringTransaction = {
                  ...linkedRecurring,
                  ...period,
                  adjustToWorkday: values.recurring.adjustToWorkday,
                  nextDate: firstOccurrenceOnOrAfter(
                    linkedRecurring.nextDate,
                    period,
                  ),
                };
                props.updater
                  .makeTransactionRecurring(
                    props.initialState,
                    txStr,
                    updatedSchedule,
                  )
                  .then(done);
              } else {
                props.updater
                  .updateTransaction(props.initialState, txStr)
                  .then(done);
              }
              return;
            }

            // --- Turning an existing (non-recurring) transaction into a
            // recurring one. --- Tag it in place and create a schedule derived
            // from it, rather than appending a duplicate transaction.
            if (props.operation === 'modify') {
              const rt: RecurringTransaction = {
                id: recurId,
                ...period,
                nextDate: firstOccurrenceOnOrAfter(values.date, period),
                endDate: undefined,
                adjustToWorkday: values.recurring.adjustToWorkday,
                payee: localPayee,
                comment: formatComment(memo, userTags),
                expenselines,
              };
              // The transaction we just tagged is the occurrence for its date, so
              // advance the schedule past it.
              const scheduleToSave = {
                ...rt,
                nextDate:
                  rt.nextDate === values.date
                    ? nextNominalDate(rt)
                    : rt.nextDate,
              };
              props.updater
                .makeTransactionRecurring(
                  props.initialState,
                  txStr,
                  scheduleToSave,
                )
                .then(done);
              return;
            }

            // --- A brand new (or cloned) recurring transaction. --- Add a first
            // occurrence immediately and save the schedule.
            const rt: RecurringTransaction = {
              id: recurId,
              ...period,
              nextDate: firstOccurrenceOnOrAfter(values.date, period),
              endDate: undefined,
              adjustToWorkday: values.recurring.adjustToWorkday,
              payee: localPayee,
              comment: formatComment(memo, userTags),
              expenselines,
            };
            props.updater.createRecurring(rt, values.date, link).then(done);
            return;
          }

          // Non-recurring save. Preserve any existing recurring marker tags so a
          // recurring instance edited without changing its recurrence keeps its
          // marker.
          const comment = formatComment(
            memo,
            [...userTags, ...preservedRecurringTags],
            link,
          );

          // This tx is not fully valid because we are not specifying a valid block.
          // It's only complete enough that we can format it into a string.
          const newTx: EnhancedTransaction = {
            blockLine: -1,
            block: {
              firstLine: -1,
              lastLine: -1,
              block: '',
            },
            type: 'tx',
            value: {
              payee: localPayee,
              // The date input provides an ISO 8601 date (YYYY-MM-DD), which is
              // written verbatim, matching recurring instances and the parser.
              date: values.date,
              expenselines,
              check: effectiveInitial.value.check,
              comment,
            },
          };

          const txStr = formatTransaction(newTx, props.currencySymbol);

          switch (props.operation) {
            case 'new':
            case 'clone':
              props.updater.appendLedger(txStr).then(done);
              break;
            case 'modify':
              props.updater
                .updateTransaction(props.initialState, txStr)
                .then(done);
              break;
          }
        }}
      >
        {(formik) => (
          <Form>
            <DirtyReporter
              dirty={formik.dirty}
              onChange={props.onDirtyChange}
            />
            {page === 1 ? (
              <>
                <Margin>
                  <Field
                    name="txType"
                    component={ButtonGroup}
                    options={[
                      ['expense', 'Expense'],
                      ['income', 'Income'],
                      ['transfer', 'Transfer'],
                    ]}
                  />
                </Margin>
                <div className="flexRow">
                  <Margin className="flexGrow">
                    <RequiredField
                      error={
                        formik.touched.total && formik.values.total === ''
                          ? 'Required'
                          : undefined
                      }
                    >
                      <Field
                        component={CurrencyInputFormik}
                        currencySymbol={props.currencySymbol}
                        name="total"
                        placeholder="Total Amount"
                      />
                    </RequiredField>
                  </Margin>
                  <Margin className="flexShrink">on</Margin>
                  <Margin className="dateField">
                    <Field type="date" name="date" />
                  </Margin>
                </div>
                {showPayee(formik.values.txType) && (
                  <Margin>
                    <RequiredField
                      error={
                        formik.touched.payee && formik.values.payee === ''
                          ? 'Required'
                          : undefined
                      }
                    >
                      <Field
                        component={TextSuggest}
                        name="payee"
                        placeholder="Payee (e.g. Obsidian.md)"
                        suggestions={props.txCache.payees}
                        onSelectValue={(payee: string) =>
                          applyPayeeAccountDefaults(formik, payee)
                        }
                      />
                    </RequiredField>
                  </Margin>
                )}
              </>
            ) : (
              <div className="expenseLines">
                <FieldArray name="lines">
                  {({ insert, remove }) => (
                    <>
                      {formik.values.lines.map((line, i) => (
                        <React.Fragment key={line.id}>
                          <ExpenseLine
                            line={line}
                            formik={formik}
                            i={i}
                            remove={remove}
                            txCache={props.txCache}
                            currencySymbol={props.currencySymbol}
                          />
                          {/* With exactly two accounts, offer a button to
                          swap them rather than re-typing both fields. */}
                          {formik.values.lines.length === 2 && i === 0 && (
                            <SwapAccounts
                              onClick={() => {
                                const [first, second] = formik.values.lines;
                                formik.setFieldValue('lines', [
                                  { ...first, account: second.account },
                                  { ...second, account: first.account },
                                ]);
                              }}
                            />
                          )}
                        </React.Fragment>
                      ))}
                      <div className="splitButtons">
                        <button
                          type="button"
                          onClick={() => {
                            const prevMaxID = formik.values.lines.reduce(
                              (max, line) => Math.max(max, line.id),
                              -1,
                            );
                            const newLine: Line = {
                              id: prevMaxID + 1,
                              account: '',
                              amount: '',
                              comment: '',
                              reconcile: '',
                            };
                            insert(formik.values.lines.length - 1, newLine);
                          }}
                        >
                          Add Split
                        </button>
                        <TagSelect
                          tag={formik.values.tag}
                          allTags={props.txCache.tags}
                          onChange={(tag) => formik.setFieldValue('tag', tag)}
                        />
                        <RecurringSelect
                          value={formik.values.recurring}
                          onChange={(recurring) =>
                            formik.setFieldValue('recurring', recurring)
                          }
                        />
                        {/* A linked file belongs to one transaction, so it is
                        not offered when editing a schedule directly. */}
                        {!recurringEdit && (
                          <LinkSelect
                            app={props.updater.app}
                            value={formik.values.link}
                            onChange={(link) =>
                              formik.setFieldValue('link', link)
                            }
                            pickVaultFile={() => props.updater.pickVaultFile()}
                            openLink={(path) => props.updater.openLink(path)}
                            linkExists={(path) =>
                              props.updater.linkExists(path)
                            }
                          />
                        )}
                      </div>
                    </>
                  )}
                </FieldArray>
                <ErrorMessage name="lines" component="div" />
              </div>
            )}

            <Margin>
              {page === 1 && (
                <div className="formButtons">
                  <button
                    type="button"
                    onClick={() => {
                      let hadError = false;
                      if (formik.values.total === '') {
                        formik.setFieldTouched('total', true, true);
                        formik.validateForm();
                        hadError = true;
                      }

                      if (
                        showPayee(formik.values.txType) &&
                        formik.values.payee === ''
                      ) {
                        formik.setFieldTouched('payee', true, true);
                        formik.validateForm();
                        hadError = true;
                      }

                      if (!hadError) {
                        // The final expense line should be set to the opposite of the total
                        const lastI = formik.values.lines.length - 1;
                        const inverse = -1 * parseFloat(formik.values.total);
                        formik.values.lines[lastI].amount = inverse.toFixed(2);
                        setPage(page + 1);
                      }
                    }}
                  >
                    Next
                  </button>
                  {deleteButton}
                </div>
              )}
              {page === 2 && (
                <div className="formButtons">
                  <button
                    type="button"
                    onClick={() => {
                      setPage(page - 1);
                    }}
                  >
                    Back
                  </button>
                  <button type="submit" disabled={formik.isSubmitting}>
                    Submit
                  </button>
                  {deleteButton}
                </div>
              )}
            </Margin>
          </Form>
        )}
      </Formik>
    </FormStyles>
  );
};
