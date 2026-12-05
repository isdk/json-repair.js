[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / validateValue

# Function: validateValue()

> **validateValue**(`value`, `walker`): [`ValidationError`](../interfaces/ValidationError.md)[]

Defined in: [validate.ts:26](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/validate.ts#L26)

A small JSON Schema validator, kept inside this package on purpose: the repair already
knows the Schema through `SchemaWalker`, and the two things a caller needs after a repair
are "does this still fail?" (to decide whether another model call is worth it) and "where
does it fail?" (to tell the model). Pulling in a full validator would duplicate the
walking this library already does.

The keywords covered are the ones that describe a shape an LLM can get wrong: `type`
(including `integer` and unions), `required`, `properties`, `patternProperties`,
`additionalProperties` (the Schema's own, or the default `RepairOptions.additionalProperties`
gives it), `items`,
`enum`, `const`, `pattern`, `format` for dates and times, numeric bounds, string length and
array length. Unknown keywords are ignored, and so is everything below a Schema that says
nothing.

`allOf` / `anyOf` / `oneOf` are read where they describe the level - `SchemaWalker` folds
their types, declared names, `items` and listed values into it before this validator sees it,
and every `allOf` branch contributes its constraints. What is still not evaluated is what
belongs to one branch of an `anyOf` / `oneOf` (`pattern`, the bounds, `required`) and
`if` / `then` / `else`: a constraint that only one alternative makes is not a constraint on
the value, and reporting it would be reporting an error the Schema does not make.

## Parameters

### value

`any`

### walker

[`SchemaWalker`](../classes/SchemaWalker.md)

## Returns

[`ValidationError`](../interfaces/ValidationError.md)[]
