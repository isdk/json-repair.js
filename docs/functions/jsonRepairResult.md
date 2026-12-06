[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / jsonRepairResult

# Function: jsonRepairResult()

> **jsonRepairResult**\<`T`\>(`input`, `schema?`, `options?`): `Promise`\<[`RepairResult`](../interfaces/RepairResult.md)\<`T`\>\>

Defined in: [repair.ts:86](https://github.com/isdk/json-repair.js/blob/main/src/repair.ts#L86)

The same repair, plus what it noticed and what it had to give up.

A repaired value that validates can still be the wrong answer, and a repair that had to
choose between fragments or throw prose away has made decisions the caller should be able
to see. `flags`, `errors`, `candidates` and `discarded` are what a caller needs to decide
whether to accept the value, hand the `errors` back to the model for another try, or give
up and ask a bigger model. `emptyMembers` is the same offer pointed at a place: which
members carry a decision this library made on the caller's switch, so a caller whose policy
is finer than the switch can settle the rest itself.

## Type Parameters

### T

`T` = `any`

## Parameters

### input

`string`

### schema?

`any`

### options?

[`RepairOptions`](../interfaces/RepairOptions.md) = `{}`

## Returns

`Promise`\<[`RepairResult`](../interfaces/RepairResult.md)\<`T`\>\>

## Example

```typescript
const { value, errors, flags } = await jsonRepairResult('```json\n{ name: Ada }\n```', schema)
if (errors.length) await retryWith(renderValidatorErrors(errors))
```
