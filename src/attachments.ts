import { App, FuzzySuggestModal, TFile } from 'obsidian';

/** Where a file attached from the device comes from. */
export type DeviceSource = 'file' | 'photos' | 'camera';

/**
 * pickDeviceFile opens the platform's file picker and resolves with the chosen
 * file, or undefined when the user cancels. `photos` limits the picker to
 * images, and `camera` asks the device to take a picture directly.
 *
 * Must be called from a user gesture (e.g. a click or menu selection).
 */
export const pickDeviceFile = (
  source: DeviceSource,
): Promise<File | undefined> =>
  new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    if (source !== 'file') {
      input.accept = 'image/*';
    }
    if (source === 'camera') {
      input.setAttribute('capture', 'environment');
    }
    input.addClass('ledger-hidden-file-input');
    document.body.appendChild(input);

    let settled = false;
    const finish = (file: File | undefined): void => {
      if (settled) {
        return;
      }
      settled = true;
      input.remove();
      resolve(file);
    };
    input.addEventListener('change', () => finish(input.files?.[0]));
    // Fired by modern browsers/Electron when the dialog is dismissed.
    input.addEventListener('cancel', () => finish(undefined));
    input.click();
  });

class VaultFileSuggestModal extends FuzzySuggestModal<TFile> {
  private chosen: TFile | undefined;

  constructor(
    app: App,
    private readonly exclude: string,
    private readonly onDone: (file: TFile | undefined) => void,
  ) {
    super(app);
    this.setPlaceholder('Search vault files…');
  }

  public getItems(): TFile[] {
    return this.app.vault
      .getFiles()
      .filter((f) => f.path !== this.exclude)
      .sort((a, b) => b.stat.mtime - a.stat.mtime);
  }

  public getItemText(file: TFile): string {
    return file.path;
  }

  public onChooseItem(file: TFile): void {
    this.chosen = file;
  }

  public onClose(): void {
    super.onClose();
    // onChooseItem runs before the modal closes, but defer anyway so the
    // choice is recorded however Obsidian orders the two calls.
    window.setTimeout(() => this.onDone(this.chosen), 0);
  }
}

/**
 * pickVaultFile lets the user choose an existing vault file (other than
 * `exclude`, the ledger file), resolving with undefined when cancelled.
 */
export const pickVaultFile = (
  app: App,
  exclude: string,
): Promise<TFile | undefined> =>
  new Promise((resolve) => {
    new VaultFileSuggestModal(app, exclude, resolve).open();
  });
