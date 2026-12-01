[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / renderValidatorErrors

# Function: renderValidatorErrors()

> **renderValidatorErrors**(`errors`, `limit?`): `string`

Defined in: [validate.ts:35](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/validate.ts#L35)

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
