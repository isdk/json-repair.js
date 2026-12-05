[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / CandidateScore

# Interface: CandidateScore

Defined in: [types.ts:377](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/types.ts#L377)

How well one fragment fits the Schema. Compared in this order:
`errors` ascending, then `requiredCovered`, `declaredCovered` descending,
then `schemaEchoKeys` ascending. A single extra key is not held against a fragment -
`additionalProperties` is the caller's business, not a ranking signal - but a fragment
built out of Schema keywords is.

Coverage counts only fields that carry a usable value: `""` and a `null` the Schema does
not allow are not "covered", which is what stops a placeholder-only fragment from beating
a fragment with real data.

## Properties

### declaredCovered

> **declaredCovered**: `number`

Defined in: [types.ts:380](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/types.ts#L380)

***

### errors

> **errors**: `number`

Defined in: [types.ts:378](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/types.ts#L378)

***

### requiredCovered

> **requiredCovered**: `number`

Defined in: [types.ts:379](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/types.ts#L379)

***

### schemaEchoKeys

> **schemaEchoKeys**: `number`

Defined in: [types.ts:387](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/types.ts#L387)

How many of those undeclared keys are JSON Schema keywords - the echo signature.

***

### undeclaredKeys

> **undeclaredKeys**: `number`

Defined in: [types.ts:385](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/types.ts#L385)

Keys the Schema never declared, by name or by `patternProperties`. Reported, and used to
rank only via `schemaEchoKeys`.
