/**
 * A stand-in for the 'obsidian' module in tests. The npm package holds only
 * type definitions; the real module is provided by the Obsidian app at
 * runtime. Add to it what the code under test needs.
 */
export const Platform = {
  isMobile: false,
  isDesktop: true,
};
