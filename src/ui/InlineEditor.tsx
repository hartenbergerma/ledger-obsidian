import { LedgerModifier } from '../file-interface';
import { ConfirmModal, Operation } from '../modals';
import { EnhancedTransaction, TransactionCache } from '../parser';
import { RecurringTransaction } from '../recurring';
import { ISettings } from '../settings';
import { emptyTransaction } from '../transaction-utils';
import { EditTransaction } from './EditTransaction';
import { ensureVisible } from './viewport';
import React from 'react';

/**
 * Editing inside the dashboard: clicking a card opens the transaction form in
 * that card. Only one card is open at a time, across the transaction and the
 * recurring list. Closing a form with unsaved changes, or opening another card
 * while it has some, first asks whether to discard them.
 *
 * Keys: `tx:<key>` for a transaction, `rt:<id>` for a schedule and NEW_KEY for
 * a new transaction (shown as a card at the top of the transaction list).
 */
export const NEW_KEY = 'new';

interface InlineEditorApi {
  openKey: string | null;
  // Open the card with this key, or close the open one (null). Asks first if
  // the open form has unsaved changes.
  request: (key: string | null) => void;
  // Close without asking (after saving or deleting).
  closeNow: () => void;
  setDirty: (dirty: boolean) => void;
}

const InlineEditorContext = React.createContext<InlineEditorApi | null>(null);

export const useInlineEditor = (): InlineEditorApi | null =>
  React.useContext(InlineEditorContext);

export const InlineEditorProvider: React.FC<{ updater: LedgerModifier }> = ({
  updater,
  children,
}): JSX.Element => {
  const [openKey, setOpenKey] = React.useState<string | null>(null);
  const dirty = React.useRef(false);
  const prompting = React.useRef(false);

  const switchTo = React.useCallback((key: string | null) => {
    dirty.current = false;
    setOpenKey(key);
  }, []);

  const api = React.useMemo<InlineEditorApi>(
    () => ({
      openKey,
      request: (key) => {
        if (key === openKey) {
          return;
        }
        if (!dirty.current || openKey === null) {
          switchTo(key);
          return;
        }
        if (prompting.current) {
          return;
        }
        prompting.current = true;
        new ConfirmModal(
          updater.app,
          'Discard changes?',
          'You have unsaved changes. Do you want to discard them?',
          'Discard',
          () => {
            prompting.current = false;
            switchTo(key);
          },
          'Keep editing',
          () => {
            prompting.current = false;
          },
        ).open();
      },
      closeNow: () => switchTo(null),
      setDirty: (value) => {
        dirty.current = value;
      },
    }),
    [openKey, updater, switchTo],
  );

  return (
    <InlineEditorContext.Provider value={api}>
      {children}
    </InlineEditorContext.Provider>
  );
};

/**
 * InlineForm is the transaction form as shown inside a card. It scrolls itself
 * into view when it opens.
 */
export const InlineForm: React.FC<{
  editor: InlineEditorApi;
  updater: LedgerModifier;
  txCache: TransactionCache;
  settings: ISettings;
  operation: Operation;
  tx?: EnhancedTransaction;
  recurring?: RecurringTransaction;
  autoFocus?: boolean;
}> = (props): JSX.Element => {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    // After the card has grown, scroll just enough to show the whole card
    // (or as much of it as fits, keeping its top in view), clear of the
    // phone's floating navigation bar.
    window.setTimeout(() => {
      const card = ref.current?.closest<HTMLElement>('.ledger-card');
      if (card) {
        ensureVisible(card);
      }
    }, 30);
  }, []);
  return (
    <div className="ledger-card-form" ref={ref}>
      <EditTransaction
        variant="inline"
        currencySymbol={props.settings.currencySymbol}
        initialState={props.tx ?? emptyTransaction}
        initialRecurring={props.recurring}
        operation={props.operation}
        updater={props.updater}
        txCache={props.txCache}
        incomeAccountsPrefix={props.settings.incomeAccountsPrefix}
        expenseAccountsPrefix={props.settings.expenseAccountsPrefix}
        onDirtyChange={props.editor.setDirty}
        close={props.editor.closeNow}
        onCancel={() => props.editor.request(null)}
        autoFocus={props.autoFocus}
      />
    </div>
  );
};
