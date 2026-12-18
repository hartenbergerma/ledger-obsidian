# Pocket Ledger

Track your money in Obsidian, in a plain text file you own. Pocket Ledger gives
you a dashboard with charts, a quick form for new transactions, and recurring
transactions. Your data stays in your vault, in the format of the
[Ledger](https://www.ledger-cli.org) and [hledger](https://hledger.org)
command line tools. No account, no cloud service, no lock-in.

![The Pocket Ledger dashboard: accounts, net worth chart and transactions](resources/screenshots/dashboard.png)

## Features

### Dashboard

- Net worth over time, or the balance or monthly profit and loss of the
  accounts you pick in the tree; the transaction list then shows only those
  accounts
- Last month, last year, all time or a custom range; the chart picks a fitting
  resolution
- Click a point or bar to list the transactions behind it
- Every account with its current balance, grouped as a tree

![Food and Transport picked in the account tree, their monthly spending as bars, and October clicked to list its transactions](resources/screenshots/account-chart.png)

### Quick entry

- One form for expenses, income and transfers, including splits across
  several accounts
- Smart, spelling-error tolerant suggestions for payees and accounts, based on
  what you use most
- Picking a payee you've used before fills in the accounts you used last time
- Built for the keyboard: Enter moves to the next field, Ctrl/⌘+Enter saves
- Edit or delete any transaction right in the list

![The add transaction form suggesting "Corner Grocery" for the misspelled "grocry"](resources/screenshots/add-transaction.png)

### Search and tags

- Typo-tolerant search over payees and memos
- Tag transactions (for example `#vacation`) and filter by tag with one click

![The search set to #vacation by the tag filter, listing the four vacation transactions](resources/screenshots/search.png)

### Recurring transactions

- Rent, salary, subscriptions: repeat every few weeks or months
- Optionally move a date that falls on a weekend or public holiday to the next
  working day (choose your country in the settings)
- Add or skip a due transaction with one click
- See your average monthly recurring income and expenses

![Recurring transactions with their schedules, the monthly averages, and a due subscription waiting to be added or skipped](resources/screenshots/recurring.png)

### Attachments

- Attach a receipt or document to a transaction: a file from your device, a
  photo (or the camera on your phone), or a file already in your vault

### Desktop and mobile

- Works on desktop, tablet and phone, with layouts that adapt to the space
  available
- On phones the form opens as a sheet that stays above the keyboard
- Record a purchase in seconds from your home screen with a shortcut to
  `obsidian://ledger`

![Pocket Ledger on a phone: the dashboard and the add transaction sheet](resources/screenshots/mobile.png)

### Plain text you own

- Everything lives in one text file in your vault, readable by Ledger and
  hledger (see [How your data is stored](#how-your-data-is-stored))
- Any file extension works (`.ledger`, `.journal`, `.md`, …)
- Renaming or moving the file, or an attached file, keeps everything linked

## Getting started

1. Install Pocket Ledger from **Settings → Community plugins**. Until it is
   listed there, install it with [BRAT](https://github.com/TfTHacker/obsidian42-brat)
   (`hartenbergerma/pocket-ledger`), or copy `main.js`, `manifest.json` and
   `styles.css` from the
   [latest release](https://github.com/hartenbergerma/pocket-ledger/releases)
   into `.obsidian/plugins/pocket-ledger/` in your vault.
2. In the plugin settings, set your currency symbol and the path of your ledger
   file (default: `transactions.ledger`). If the file doesn't exist yet, Pocket
   Ledger creates it with a short example.
3. Open the dashboard with the chart icon in the ribbon, or open the ledger
   file itself. Add transactions with the ribbon's ledger icon, the round
   ledger button above the transaction list, or the command palette.

## Setting up your accounts

Ledger accounts are names with colons, from general to specific, like
`Expenses:Food:Groceries`. Pocket Ledger tells accounts apart by their first
part, so put each account under one of these four:

| Top level     | For                               | Example                   |
| ------------- | --------------------------------- | ------------------------- |
| `Assets`      | what you own: bank accounts, cash | `Assets:Checking`         |
| `Liabilities` | what you owe: credit cards, loans | `Liabilities:Credit Card` |
| `Income`      | where money comes from            | `Income:Salary`           |
| `Expenses`    | what you spend money on           | `Expenses:Food:Groceries` |

Your net worth is your assets minus what you owe. A transaction counts as
income when it uses an `Income` account, as an expense when it uses an
`Expenses` account, and as a transfer otherwise (e.g. paying off the credit
card).

Using other names, such as `Ausgaben` instead of `Expenses`? Set the
**account prefixes** in the settings to your top-level names: the full names,
not aliases. Account types declared in the file (`account Ausgaben ; type: X`)
are read too, but the prefixes decide what counts as income or an expense, so
keep them in sync.

To start, record what you have today in one transaction against an equity
account:

```ledger
2026-01-01 Opening balances
    Assets:Checking            $3200.00
    Assets:Savings             $8500.00
    Liabilities:Credit Card    $-420.00
    Equity:Opening Balances
```

The last line has no amount, so it takes whatever balances the transaction.
Money you owe is negative. An account shows up in the suggestions once a
transaction uses it, or once you declare it (`account Expenses:Pets`).

## Commands

| Command                         | What it does                                       |
| ------------------------------- | -------------------------------------------------- |
| Pocket Ledger: Add transaction  | Opens the form to add a transaction                |
| Pocket Ledger: Open dashboard   | Shows the dashboard for your ledger file           |
| Pocket Ledger: Reset tutorial   | Shows the short dashboard tour again (desktop)     |

To edit the file as text, use the pencil icon at the top of the dashboard.
Switching back to reading view returns to the dashboard.

## Settings

- **Currency symbol**: put in front of every amount, e.g. `$` or `€`.
- **Ledger file**: the file Pocket Ledger reads and writes.
- **Attachment folder**: where attached files are saved. Empty means Obsidian's
  attachment folder plus `/ledger`.
- **Account prefixes**: your top-level account names (default `Assets`,
  `Expenses`, `Income`, `Liabilities`); see
  [Setting up your accounts](#setting-up-your-accounts).
- **Account name segments**: show account names in full, or only their last
  parts (`Food:Groceries` instead of `Expenses:Food:Groceries`).
- **Holiday country**: whose public holidays count when a recurring
  transaction moves to the next working day.

## How your data is stored

Transactions are written in the usual Ledger format. Pocket Ledger keeps its
extras in places the Ledger tools ignore or understand:

```ledger
; Account types, as in hledger, decide which accounts the form suggests
account Assets       ; type: A
account Expenses     ; type: X

; A recurring transaction (Ledger's periodic transaction syntax)
~ every 1st day of month    Maple Court Apartments    ; recur:k7m2p9qa next:2027-01-01 int:1 unit:month dom:1 workday:no
    Expenses:Housing:Rent    $1650.00
    Assets:Checking

; A tag and an attachment live in the transaction's comment
2026-04-11 Hardware Hub    ; cordless drill #home [[Attachments/ledger/receipt.png]]
    Expenses:Home:Tools    $149.00
    Liabilities:Credit Card
```

You can keep editing the file by hand or with other tools; the dashboard
updates when the file changes. Pocket Ledger handles the common parts of the
format (transactions, comments, aliases, account declarations and periodic
transactions) with one currency symbol. Lines it can't read are listed on the
dashboard instead of being dropped.

New to plain text accounting? <https://plaintextaccounting.org> is a good
place to start.

## Credits

Pocket Ledger is a fork of [Ledger for Obsidian](https://github.com/tgrosinger/ledger-obsidian)
by Tony Grosinger.

## License

[GPL-3.0](LICENSE)
