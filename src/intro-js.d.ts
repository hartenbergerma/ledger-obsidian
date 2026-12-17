// intro.js 4.x ships no types, and intro.js-react's types import these two
// from it. Only what intro.js-react needs is declared; the dashboard tour
// passes no options and does not use the IntroJs instance.
declare module 'intro.js' {
  export type Options = Record<string, unknown>;
  export type IntroJs = unknown;
}
