/**
 * @packageDocumentation
 * A schema-guided JSON repair library specifically designed for LLM-generated outputs.
 */

export * from './types.js'
export * from './walker/index.js'
export * from './parser.js'
export * from './repair.js'
export * from './locate.js'
export * from './validate.js'
export * from './score.js'
// The pieces of the option parsing that are part of the published contract: the default
// separator set a `keyMatching.separators` replaces, and the resolved form a `SchemaWalker`
// reports. The functions that produce them stay internal.
export { KEY_SEPARATORS } from './options.js'
export type { ResolvedKeyMatching } from './options.js'
