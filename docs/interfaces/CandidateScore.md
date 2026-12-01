[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / CandidateScore

# Interface: CandidateScore

Defined in: [types.ts:325](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L325)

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

Defined in: [types.ts:328](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L328)

***

### errors

> **errors**: `number`

Defined in: [types.ts:326](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L326)

***

### requiredCovered

> **requiredCovered**: `number`

Defined in: [types.ts:327](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L327)

***

### schemaEchoKeys

> **schemaEchoKeys**: `number`

Defined in: [types.ts:332](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L332)

How many of those undeclared keys are JSON Schema keywords - the echo signature.

***

### undeclaredKeys

> **undeclaredKeys**: `number`

Defined in: [types.ts:330](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L330)

Keys the Schema never declared. Reported, and used to rank only via `schemaEchoKeys`.
