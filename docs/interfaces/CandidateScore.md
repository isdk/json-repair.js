[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / CandidateScore

# Interface: CandidateScore

Defined in: [types.ts:419](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L419)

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

Defined in: [types.ts:422](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L422)

***

### errors

> **errors**: `number`

Defined in: [types.ts:420](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L420)

***

### requiredCovered

> **requiredCovered**: `number`

Defined in: [types.ts:421](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L421)

***

### schemaEchoKeys

> **schemaEchoKeys**: `number`

Defined in: [types.ts:429](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L429)

How many of those undeclared keys are JSON Schema keywords - the echo signature.

***

### undeclaredKeys

> **undeclaredKeys**: `number`

Defined in: [types.ts:427](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L427)

Keys the Schema never declared, by name or by `patternProperties`. Reported, and used to
rank only via `schemaEchoKeys`.
