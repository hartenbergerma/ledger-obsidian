/**
 * Helpers that keep form fields and their suggestion lists clear of the
 * on-screen keyboard.
 *
 * Obsidian's mobile app publishes the keyboard height as the CSS variable
 * `--keyboard-height`. Depending on the platform the app window itself may
 * also shrink when the keyboard opens. Subtracting the keyboard height from
 * the current window height would then count the keyboard twice (leaving a
 * gap the size of the keyboard). Instead the keyboard's top edge is taken
 * from the window's full height, i.e. its height while the keyboard was
 * closed, so both cases (and the visual viewport, where a webview reports
 * it) give the same answer: the area of the screen the user can actually
 * see, in the same coordinates getBoundingClientRect uses.
 */

export interface VisibleBounds {
  top: number;
  bottom: number;
}

const keyboardHeight = (): number => {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(
    '--keyboard-height',
  );
  const n = parseFloat(raw);
  return Number.isNaN(n) ? 0 : n;
};

// The window height without the keyboard, per window width (so rotating the
// phone does not mix up portrait and landscape).
const fullHeights = new Map<number, number>();

const fullHeight = (): number => {
  const width = window.innerWidth;
  const known = Math.max(fullHeights.get(width) ?? 0, window.innerHeight);
  // Only ever raise the remembered height: the window may shrink for the
  // keyboard a moment before Obsidian publishes the keyboard height, and that
  // shrunken height must not be mistaken for the full one.
  if (keyboardHeight() === 0) {
    fullHeights.set(width, known);
  }
  return known;
};

// Record the full height as it changes, so it is known before a form opens
// with the keyboard already up (e.g. from the command palette).
if (typeof window !== 'undefined') {
  window.addEventListener('resize', () => void fullHeight());
}

export const visibleBounds = (): VisibleBounds => {
  const vv = window.visualViewport;
  const top = vv ? vv.offsetTop : 0;
  const vvBottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
  const keyboardTop = fullHeight() - keyboardHeight();
  return {
    top,
    bottom: Math.min(vvBottom, window.innerHeight, keyboardTop),
  };
};

/**
 * keyboardOpen reports whether the on-screen keyboard is up, however the
 * platform shows it (Obsidian's variable, or a smaller window or viewport).
 */
export const keyboardOpen = (): boolean =>
  keyboardHeight() > 0 || visibleBounds().bottom < fullHeight() - 50;

/** The nearest ancestor that scrolls vertically. */
const scrollParent = (el: HTMLElement): HTMLElement | null => {
  let node = el.parentElement;
  while (node) {
    const style = getComputedStyle(node);
    if (
      /(auto|scroll)/.test(style.overflowY) &&
      node.scrollHeight > node.clientHeight
    ) {
      return node;
    }
    node = node.parentElement;
  }
  return null;
};

/**
 * ensureVisible scrolls `el` into the visible area, leaving `reserve` pixels
 * below it (room for a suggestion list). It scrolls only as far as needed and
 * never pushes the top of `el` out of view.
 */
export const ensureVisible = (el: HTMLElement, reserve = 0): void => {
  const parent = scrollParent(el);
  if (!parent) {
    return;
  }
  const bounds = visibleBounds();
  const parentRect = parent.getBoundingClientRect();
  const visTop = Math.max(bounds.top, parentRect.top);
  // Obsidian's floating navigation bar on phones covers the bottom of the
  // workspace (but not the Add window, which sits above it).
  const navbar = document.querySelector<HTMLElement>('.mobile-navbar');
  const navTop =
    navbar &&
    getComputedStyle(navbar).display !== 'none' &&
    navbar.getClientRects().length > 0 &&
    !el.closest('.modal')
      ? navbar.getBoundingClientRect().top
      : Infinity;
  const visBottom = Math.min(bounds.bottom, parentRect.bottom, navTop);
  const rect = el.getBoundingClientRect();
  const overflow = rect.bottom + reserve + 8 - visBottom;
  if (overflow > 0) {
    parent.scrollTop += Math.min(overflow, Math.max(0, rect.top - visTop - 8));
  } else if (rect.top < visTop) {
    parent.scrollTop -= visTop - rect.top + 8;
  }
};

/**
 * onVisibleAreaChange calls `cb` whenever the visible area may have changed
 * (keyboard opening or closing, rotation, window resize). Returns a cleanup
 * function.
 */
export const onVisibleAreaChange = (cb: () => void): (() => void) => {
  const vv = window.visualViewport;
  window.addEventListener('resize', cb);
  vv?.addEventListener('resize', cb);
  vv?.addEventListener('scroll', cb);
  // Obsidian updates --keyboard-height on the body without necessarily
  // resizing the window.
  const observer =
    typeof MutationObserver !== 'undefined'
      ? new MutationObserver(cb)
      : undefined;
  observer?.observe(document.body, {
    attributes: true,
    attributeFilter: ['style', 'class'],
  });
  observer?.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['style', 'class'],
  });
  return () => {
    window.removeEventListener('resize', cb);
    vv?.removeEventListener('resize', cb);
    vv?.removeEventListener('scroll', cb);
    observer?.disconnect();
  };
};
