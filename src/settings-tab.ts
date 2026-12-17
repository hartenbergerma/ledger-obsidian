import { supportedCountries } from './holidays';
import LedgerPlugin from './main';
import { normalizePath, PluginSettingTab, Setting } from 'obsidian';

export class SettingsTab extends PluginSettingTab {
  private readonly plugin: LedgerPlugin;

  constructor(plugin: LedgerPlugin) {
    super(plugin.app, plugin);
    this.plugin = plugin;
  }

  public display(): void {
    const { containerEl } = this;
    containerEl.empty();

    new Setting(containerEl)
      .setName('Currency symbol')
      .setDesc('Prefixes all transaction amounts')
      .addText((text) => {
        text.setPlaceholder('$').setValue(this.plugin.settings.currencySymbol);
        text.inputEl.onblur = (e: FocusEvent) => {
          this.plugin.settings.currencySymbol = (
            e.target as HTMLInputElement
          ).value;
          void this.plugin.saveSettings();
        };
      });

    new Setting(containerEl)
      .setName('Ledger file')
      .setDesc(
        'Path in the Vault to your Ledger file. Any file extension is ' +
          'supported (e.g. .ledger or .md). NOTE: If you use Obsidian Sync ' +
          'with a non-Markdown extension, you must enable "Sync all other ' +
          'types".',
      )
      .addText((text) => {
        text
          .setValue(this.plugin.settings.ledgerFile)
          .setPlaceholder('transactions.ledger');
        text.inputEl.onblur = (e: FocusEvent) => {
          const target = e.target as HTMLInputElement;
          const newValue = target.value.trim();

          // Any extension is allowed; only require a non-empty path.
          if (newValue !== '') {
            this.plugin.settings.ledgerFile = normalizePath(newValue);
            void this.plugin.saveSettings();
          }
        };
      });

    new Setting(containerEl)
      .setName('Attachment folder')
      .setDesc(
        'Folder where pictures and files linked to transactions are saved. ' +
          'Leave empty to use Obsidian\'s attachment folder + "/ledger".',
      )
      .addText((text) => {
        text
          .setValue(this.plugin.settings.attachmentFolder)
          .setPlaceholder(this.plugin.attachmentFolder(true));
        text.inputEl.onblur = (e: FocusEvent) => {
          const value = (e.target as HTMLInputElement).value.trim();
          // Empty means the default folder; normalizePath would turn it into
          // the vault root.
          this.plugin.settings.attachmentFolder =
            value === '' ? '' : normalizePath(value);
          void this.plugin.saveSettings();
        };
      });

    new Setting(containerEl)
      .setName('Account prefixes')
      .setDesc(
        'Accounts are grouped into a hierarchy by separating the parts ' +
          'with a colon, e.g. "Expenses:Food:Groceries". The prefixes ' +
          'below tell which accounts are assets, expenses, income and ' +
          'liabilities. Accounts declared in the ledger file with an ' +
          'account directive and a "type:" tag (e.g. "account Cash  ; ' +
          'type: A") use their declared type instead.',
      )
      .setHeading();

    new Setting(containerEl)
      .setName('Asset account prefix')
      .setDesc(
        'The account prefix used for grouping asset accounts. If you use aliases in your Ledger file, this must be the unaliased account prefix, e.g. "Assets" instead of "a"',
      )
      .addText((text) => {
        text.setValue(this.plugin.settings.assetAccountsPrefix);
        text.inputEl.onblur = (e: FocusEvent) => {
          this.plugin.settings.assetAccountsPrefix = (
            e.target as HTMLInputElement
          ).value;
          void this.plugin.saveSettings();
        };
      });

    new Setting(containerEl)
      .setName('Expense account prefix')
      .setDesc(
        'The account prefix used for grouping expense accounts. If you use aliases in your Ledger file, this must be the unaliased account prefix, e.g. "Expenses" instead of "e"',
      )
      .addText((text) => {
        text.setValue(this.plugin.settings.expenseAccountsPrefix);
        text.inputEl.onblur = (e: FocusEvent) => {
          this.plugin.settings.expenseAccountsPrefix = (
            e.target as HTMLInputElement
          ).value;
          void this.plugin.saveSettings();
        };
      });

    new Setting(containerEl)
      .setName('Income account prefix')
      .setDesc(
        'The account prefix used for grouping income accounts. If you use aliases in your Ledger file, this must be the unaliased account prefix, e.g. "Income" instead of "i"',
      )
      .addText((text) => {
        text.setValue(this.plugin.settings.incomeAccountsPrefix);
        text.inputEl.onblur = (e: FocusEvent) => {
          this.plugin.settings.incomeAccountsPrefix = (
            e.target as HTMLInputElement
          ).value;
          void this.plugin.saveSettings();
        };
      });

    new Setting(containerEl)
      .setName('Liability account prefix')
      .setDesc(
        'The account prefix used for grouping liability accounts. If you use aliases in your Ledger file, this must be the unaliased account prefix, e.g. "Liabilities" instead of "l"',
      )
      .addText((text) => {
        text.setValue(this.plugin.settings.liabilityAccountsPrefix);
        text.inputEl.onblur = (e: FocusEvent) => {
          this.plugin.settings.liabilityAccountsPrefix = (
            e.target as HTMLInputElement
          ).value;
          void this.plugin.saveSettings();
        };
      });

    new Setting(containerEl)
      .setName('Account name segments')
      .setDesc(
        'How much of each account name the transaction and recurring lists ' +
          'show, counted in segments (the parts between colons) from the ' +
          'end. e.g. for "Expenses:Housing:Rent", 2 segments show ' +
          '"Housing:Rent" and 1 segment shows "Rent".',
      )
      .addDropdown((dropdown) => {
        dropdown.addOption('0', 'Full name');
        dropdown.addOption('3', 'Last 3 segments');
        dropdown.addOption('2', 'Last 2 segments');
        dropdown.addOption('1', 'Last segment');
        dropdown.setValue(String(this.plugin.settings.accountNameSegments));
        dropdown.onChange((value) => {
          this.plugin.settings.accountNameSegments = parseInt(value, 10);
          void this.plugin.saveSettings();
        });
      });

    new Setting(containerEl).setName('Recurring transactions').setHeading();

    new Setting(containerEl)
      .setName('Holiday country')
      .setDesc(
        'Country whose public holidays are used when a recurring transaction ' +
          'is set to move onto the next working day. Weekends are always ' +
          'treated as non-working days.',
      )
      .addDropdown((dropdown) => {
        supportedCountries.forEach((country) => {
          dropdown.addOption(country.code, country.name);
        });
        dropdown.setValue(this.plugin.settings.holidayCountry);
        dropdown.onChange((value) => {
          this.plugin.settings.holidayCountry = value;
          void this.plugin.saveSettings();
        });
      });
  }
}
