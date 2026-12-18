import { TourStep } from './Tour';
import { WorkspaceLeaf } from 'obsidian';
import React from 'react';

/** Labels of the plugin's buttons, which the tour looks for. */
export const ADD_RIBBON_LABEL = 'Add transaction';
export const DASHBOARD_RIBBON_LABEL = 'Open ledger dashboard';
export const RAW_VIEW_ACTION_LABEL = 'Switch to Markdown View';

/** The Ledger manual's section on declaring accounts. */
const LEDGER_ACCOUNTS_DOC =
  'https://ledger-cli.org/doc/ledger3.html#Keeping-it-Consistent';

/** A link that opens in the browser rather than in Obsidian's window. */
const ExternalLink: React.FC<{ href: string }> = ({ href, children }) => (
  <a className="external-link" href={href} target="_blank" rel="noopener">
    {children}
  </a>
);

export interface TutorialEnv {
  /** The leaf the tour started in, showing the dashboard. */
  leaf: WorkspaceLeaf;
  /** The configured ledger file's path. */
  ledgerFile: string;
  /** A phone or tablet: tap rather than click. */
  mobile: boolean;
  /** Whether the leaf shows the dashboard. */
  isDashboard: () => boolean;
  /** Whether the leaf shows the ledger file as text. */
  isRawLedger: () => boolean;
}

const shown = (el: Element | null | undefined): el is HTMLElement =>
  !!el && el.isConnected && el.getClientRects().length > 0;

/**
 * tutorialSteps returns the dashboard tour: a look around the dashboard,
 * adding a transaction (with where its accounts come from), the ledger file as
 * text, and the buttons that open all this from anywhere in Obsidian.
 */
export const tutorialSteps = (env: TutorialEnv): TourStep[] => {
  const view = (): HTMLElement => env.leaf.view.containerEl;
  const doc = (): Document => view().doc;
  const inView = (selector: string): HTMLElement[] => {
    const el = view().querySelector<HTMLElement>(selector);
    return shown(el) ? [el] : [];
  };

  // The form being filled in: the dashboard's own, or the Add window if the
  // user opened that instead. A window opens on top, so the last one wins.
  const form = (): HTMLElement | null => {
    const forms = Array.from(
      doc().querySelectorAll<HTMLElement>('.ledger-form'),
    ).filter(shown);
    return forms.length > 0 ? forms[forms.length - 1] : null;
  };
  const formOpen = (): boolean => form() !== null;
  const inForm = (selector: string) => (): HTMLElement[] => {
    const el = form()?.querySelector<HTMLElement>(selector);
    return shown(el) ? [el] : [];
  };

  const readingToggle = (): HTMLElement | null => {
    const actions = Array.from(
      view().querySelectorAll<HTMLElement>('.view-action'),
    ).filter(shown);
    return (
      actions.find((a) => a.querySelector('svg.lucide-book-open')) ??
      actions.find((a) =>
        (a.getAttribute('aria-label') ?? '').startsWith(
          'Current view: editing',
        ),
      ) ??
      null
    );
  };

  const ribbonButtons = (): HTMLElement[] =>
    Array.from(
      doc().querySelectorAll<HTMLElement>('.side-dock-ribbon-action'),
    ).filter(
      (el) =>
        shown(el) &&
        [ADD_RIBBON_LABEL, DASHBOARD_RIBBON_LABEL].includes(
          el.getAttribute('aria-label') ?? '',
        ),
    );
  const navbarMenu = (): HTMLElement[] => {
    const el = doc().querySelector<HTMLElement>('.mobile-navbar-action-menu');
    return shown(el) ? [el] : [];
  };

  const click = env.mobile ? 'Tap' : 'Click';
  const fileName = env.ledgerFile.split('/').pop() ?? env.ledgerFile;

  return [
    {
      id: 'welcome',
      title: 'Welcome to Pocket Ledger',
      body: (
        <p>
          This short tour shows you around the dashboard and walks you through
          adding your first transaction. Everything is kept as plain text in
          your ledger file, <code>{fileName}</code>.
        </p>
      ),
      action: { label: 'Start the tour' },
    },
    {
      id: 'accounts',
      title: 'Your accounts',
      applies: env.isDashboard,
      targets: () =>
        env.mobile
          ? inView('.ledger-mobile-account-toggle')
          : inView('.ledger-account-list'),
      body: env.mobile ? (
        <p>
          Tap here to see your accounts and their balances. Pick an account to
          see its chart and its transactions.
        </p>
      ) : (
        <p>
          Your accounts and their balances. Click an account to see its chart
          and its transactions, or click several to compare them.
        </p>
      ),
    },
    {
      id: 'time-frame',
      title: 'Time frame',
      applies: env.isDashboard,
      targets: () => inView('.ledger-daterange-selectors'),
      body: <p>Choose the time frame for the chart and the lists below it.</p>,
    },
    {
      id: 'chart',
      title: 'Chart',
      applies: env.isDashboard,
      targets: () => inView('.ct-chart'),
      body: <p>{click} a point or a bar to list the transactions behind it.</p>,
    },
    {
      id: 'add',
      title: 'Add a transaction',
      applies: () => env.isDashboard() || formOpen(),
      targets: () => inView('.ledger-toolbar-add'),
      doneWhen: formOpen,
      body: (
        <p>
          This button adds a transaction. {click} it now, and the tour shows you
          what goes where.
        </p>
      ),
      action: {
        label: 'Open the form',
        run: () => inView('.ledger-toolbar-add')[0]?.click(),
      },
    },
    {
      id: 'amount',
      title: 'Amount and type',
      applies: formOpen,
      targets: inForm('.ledger-amount'),
      noBack: true,
      body: (
        <p>
          Enter the amount. The button in front of it is the type: − for an
          expense, + for income, ⇄ for a transfer between your own accounts.{' '}
          {click} it to change the type; it also follows the accounts you pick.
        </p>
      ),
    },
    {
      id: 'payee',
      title: 'Payee',
      applies: formOpen,
      targets: inForm('.ledger-payee'),
      body: (
        <p>
          Who you paid, or who paid you. Pick a payee you have used before and
          the accounts are filled in from last time.
        </p>
      ),
    },
    {
      id: 'accounts-fields',
      title: 'From and To',
      applies: formOpen,
      targets: inForm('.ledger-accounts'),
      body: (
        <p>
          From is where the money comes from, such as your bank account or
          credit card. To is what it was for.
        </p>
      ),
    },
    {
      id: 'new-accounts',
      title: 'New accounts',
      applies: formOpen,
      targets: inForm('.ledger-accounts'),
      body: (
        <p>
          The suggestions are the accounts in your ledger file. To add a new
          account, write it into the file on a line of its own, e.g.{' '}
          <code>account Expenses:Pets</code>. The next steps show you where.
        </p>
      ),
    },
    {
      id: 'extras',
      title: 'Extras',
      applies: formOpen,
      targets: inForm('.ledger-chips'),
      body: (
        <p>
          Optional: a tag, a repeat (for rent or your salary), a memo, or a
          receipt to attach.
        </p>
      ),
    },
    {
      id: 'save',
      title: 'Save it',
      applies: formOpen,
      targets: inForm('.ledger-form-actions'),
      body: (
        <p>
          {click} Add to save the transaction to your ledger file, or Cancel to
          close the form without saving.
        </p>
      ),
      action: null,
      hint: 'Add or Cancel to go on',
    },
    {
      id: 'raw',
      title: 'Your ledger file',
      applies: () => env.isDashboard() || env.isRawLedger(),
      targets: () =>
        inView(`.view-action[aria-label="${RAW_VIEW_ACTION_LABEL}"]`),
      doneWhen: env.isRawLedger,
      body: (
        <p>
          Your ledger is a plain text file. {click} the pencil to open it as
          text.
        </p>
      ),
    },
    {
      id: 'raw-open',
      title: 'Edit it as text',
      applies: env.isRawLedger,
      uncounted: true,
      noBack: true,
      targets: () => {
        const toggle = readingToggle();
        return toggle ? [toggle] : [];
      },
      doneWhen: env.isDashboard,
      body: (
        <>
          <p>
            This is all there is to your ledger. Add accounts on lines of their
            own, e.g. <code>account Expenses:Pets</code>, and the form suggests
            them. The Ledger manual explains{' '}
            <ExternalLink href={LEDGER_ACCOUNTS_DOC}>
              declaring accounts
            </ExternalLink>
            .
          </p>
          <p>
            You can also change any transaction here. Changes are saved as you
            type.
          </p>
          <p>{click} the book to go back to the dashboard.</p>
        </>
      ),
      action: {
        label: 'Back to the dashboard',
        run: () => readingToggle()?.click(),
      },
    },
    {
      id: 'anywhere',
      title: 'From anywhere in Obsidian',
      // Beside the sidebar's buttons rather than over the dashboard.
      prefer: 'right',
      // Phones keep the sidebar's buttons in the navigation bar's menu.
      targets: () => {
        const menu = navbarMenu();
        return menu.length > 0 ? menu : ribbonButtons();
      },
      body: () => {
        if (navbarMenu().length > 0) {
          return (
            <p>
              On your phone, the sidebar buttons are in this menu. Tap it to
              find <b>{ADD_RIBBON_LABEL}</b> and <b>{DASHBOARD_RIBBON_LABEL}</b>
              , from any note.
            </p>
          );
        }
        if (ribbonButtons().length > 0) {
          return (
            <p>
              These buttons in the sidebar add a transaction and open this
              dashboard, from any note.
            </p>
          );
        }
        return (
          <p>
            Add a transaction or open this dashboard from any note with the
            commands <b>Pocket Ledger: Add transaction</b> and{' '}
            <b>Pocket Ledger: Open dashboard</b>.
          </p>
        );
      },
    },
    {
      id: 'done',
      title: 'You are all set',
      body: (
        <>
          <p>
            Tip: a home screen shortcut to <code>obsidian://ledger</code> opens
            the form right away.
          </p>
          <p>
            To see this tour again, run <b>Pocket Ledger: Start tutorial</b>{' '}
            from the command palette. Questions or ideas? Visit the{' '}
            <ExternalLink href="https://github.com/hartenbergerma/pocket-ledger/issues">
              GitHub issues
            </ExternalLink>
            .
          </p>
        </>
      ),
    },
  ];
};
