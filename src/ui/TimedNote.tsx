import React from 'react';

/** How long a note stays up before it fades out. */
export const NOTE_MS = 5000;
const FADE_MS = 250;

export const InfoIcon = (): JSX.Element => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="12" cy="12" r="10" />
    <path d="M12 16v-4" />
    <path d="M12 8h.01" />
  </svg>
);

/**
 * TimedNote shows an (i) note under a form row for a few seconds, then fades
 * it out. It shows again whenever `text` or `trigger` changes while `text` is
 * set, and goes away at once when `text` is cleared.
 */
export const TimedNote: React.FC<{
  text?: string;
  trigger?: string | number;
}> = ({ text, trigger }): JSX.Element | null => {
  const [state, setState] = React.useState<'shown' | 'leaving' | null>(null);
  const [shownText, setShownText] = React.useState(text);

  React.useEffect(() => {
    if (!text) {
      setState(null);
      return;
    }
    setShownText(text);
    setState('shown');
    const leave = window.setTimeout(() => setState('leaving'), NOTE_MS);
    const hide = window.setTimeout(() => setState(null), NOTE_MS + FADE_MS);
    return () => {
      window.clearTimeout(leave);
      window.clearTimeout(hide);
    };
  }, [text, trigger]);

  if (!state) {
    return null;
  }
  return (
    <div
      className={`ledger-form-note${state === 'leaving' ? ' is-leaving' : ''}`}
      role="status"
    >
      <InfoIcon />
      <span>{shownText}</span>
    </div>
  );
};
