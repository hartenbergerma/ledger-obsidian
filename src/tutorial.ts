import { LedgerViewType } from './ledgerview';
import type LedgerPlugin from './main';
import { Tour } from './ui/Tour';
import { tutorialSteps } from './ui/tutorialSteps';
import { MarkdownView, Platform, WorkspaceLeaf } from 'obsidian';
import React from 'react';
import ReactDOM from 'react-dom';

/** tutorialIndex once the tour was finished or closed. */
export const TUTORIAL_DONE = -1;

/** How long the dashboard gets to draw before the tour starts, in ms. */
const START_DELAY = 400;

/**
 * Tutorial runs the dashboard tour (see ui/tutorialSteps.tsx). It belongs to
 * the plugin rather than to the dashboard: the tour goes on while the add form
 * is open and while the ledger file is shown as text, and the dashboard
 * redrawing (e.g. after saving a transaction) must not restart it.
 */
export class Tutorial {
  private readonly plugin: LedgerPlugin;
  private root: HTMLElement | null = null;
  private leaf: WorkspaceLeaf | null = null;
  private pending: number | null = null;

  constructor(plugin: LedgerPlugin) {
    this.plugin = plugin;
    plugin.registerEvent(
      plugin.app.workspace.on('layout-change', this.stopIfLeafGone),
    );
    plugin.register(() => this.stop());
  }

  public get running(): boolean {
    return this.root !== null;
  }

  /**
   * maybeStart starts the tour in `leaf` the first time the dashboard is
   * shown, until the user has finished or closed it once.
   */
  public maybeStart(leaf: WorkspaceLeaf): void {
    if (
      this.running ||
      this.pending !== null ||
      this.plugin.settings.tutorialIndex === TUTORIAL_DONE
    ) {
      return;
    }
    this.startSoon(leaf);
  }

  /** startSoon starts the tour in `leaf` once the dashboard has drawn. */
  public startSoon(leaf: WorkspaceLeaf): void {
    const win = leaf.view.containerEl.win;
    if (this.pending !== null) {
      win.clearTimeout(this.pending);
    }
    this.pending = win.setTimeout(() => {
      this.pending = null;
      // Only in a dashboard the user can see (not a background tab).
      if (
        leaf.view.getViewType() === LedgerViewType &&
        leaf.view.containerEl.isShown()
      ) {
        this.start(leaf);
      }
    }, START_DELAY);
  }

  public stop(): void {
    if (this.root) {
      ReactDOM.unmountComponentAtNode(this.root);
      this.root.remove();
    }
    this.root = null;
    this.leaf = null;
  }

  private start(leaf: WorkspaceLeaf): void {
    this.stop();
    const doc = leaf.view.containerEl.doc;
    const ledgerFile = this.plugin.settings.ledgerFile;
    this.leaf = leaf;
    this.root = doc.body.createDiv({ cls: 'ledger-tour' });
    const steps = tutorialSteps({
      leaf,
      ledgerFile,
      mobile: Platform.isMobile,
      isDashboard: () => leaf.view.getViewType() === LedgerViewType,
      isRawLedger: () =>
        leaf.view instanceof MarkdownView &&
        leaf.view.file?.path === ledgerFile,
    });
    ReactDOM.render(
      React.createElement(Tour, { steps, doc, onEnd: this.end }),
      this.root,
    );
  }

  // Finished or closed: the tour does not come back on its own.
  private readonly end = (): void => {
    this.stop();
    this.plugin.settings.tutorialIndex = TUTORIAL_DONE;
    void this.plugin.saveData(this.plugin.settings);
  };

  // The tour's leaf was closed, or shows something other than the ledger:
  // drop the tour. It starts again the next time the dashboard opens.
  private readonly stopIfLeafGone = (): void => {
    const leaf = this.leaf;
    if (!leaf) {
      return;
    }
    const view = leaf.view;
    const stillLedger =
      view.getViewType() === LedgerViewType ||
      (view instanceof MarkdownView &&
        view.file?.path === this.plugin.settings.ledgerFile);
    if (!view.containerEl.isConnected || !stillLedger) {
      this.stop();
    }
  };
}
