// Obsidian defines activeDocument and activeWindow on every window. The code
// under test uses them, so point them at the test runner's DOM.
Object.assign(globalThis, { activeDocument: document, activeWindow: window });
