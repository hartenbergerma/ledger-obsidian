import grammar from '../grammar/ledger';
import { CompiledRules, Grammar, Parser } from 'nearley';

/**
 * newLedgerParser returns a parser for the ledger grammar. It has a module of
 * its own so the parser and the recurring transactions can share it without
 * importing each other.
 *
 * The grammar module is generated at build time (grammar/ledger.ts, not
 * committed). Where it has not been generated, such as in the community
 * review's lint, it has no type; going through `unknown` types it either way.
 */
const compiled: unknown = grammar;

export const newLedgerParser = (): Parser =>
  new Parser(Grammar.fromCompiled(compiled as CompiledRules));
