[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / validateValue

# Function: validateValue()

> **validateValue**(`value`, `walker`): [`ValidationError`](../interfaces/ValidationError.md)[]

Defined in: [validate.ts:18](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/validate.ts#L18)

A small JSON Schema validator, kept inside this package on purpose: the repair already
knows the Schema through `SchemaWalker`, and the two things a caller needs after a repair
are "does this still fail?" (to decide whether another model call is worth it) and "where
does it fail?" (to tell the model). Pulling in a full validator would duplicate the
walking this library already does.

The keywords covered are the ones that describe a shape an LLM can get wrong: `type`
(including `integer` and unions), `required`, `properties`, `additionalProperties: false`,
`items`, `enum`, `const`, `pattern`, `format` for dates and times, numeric bounds, string
length and array length. Unknown keywords are ignored, and so is everything below a Schema
that says nothing - notably `anyOf` / `oneOf` / `allOf` are not evaluated, so a Schema built
out of them reports no errors and the fragment ranking falls back to coverage alone.

## Parameters

### value

`any`

### walker

[`SchemaWalker`](../classes/SchemaWalker.md)

## Returns

[`ValidationError`](../interfaces/ValidationError.md)[]
