[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / renderValidatorErrors

# Function: renderValidatorErrors()

> **renderValidatorErrors**(`errors`, `limit?`): `string`

Defined in: [validate.ts:43](https://github.com/isdk/json-repair.js/blob/3bc717ae3afc3542ac1294f0813b1f197cf6be19/src/validate.ts#L43)

Renders validation errors the way a repair prompt needs them: one `path: message` line
each, short enough that a 360M-parameter model still follows it. Paths point at the field,
so the model has something concrete to fix rather than a document to re-read.

## Parameters

### errors

[`ValidationError`](../interfaces/ValidationError.md)[]

### limit?

`number` = `6`

How many lines to emit. More than a handful of simultaneous complaints is
wasted on a small model; it fixes the first few and breaks the rest.

## Returns

`string`
