[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / scoreCandidate

# Function: scoreCandidate()

> **scoreCandidate**(`value`, `walker`): `object`

Defined in: [score.ts:17](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/score.ts#L17)

How well a value fits the Schema, measured rather than felt.

Counting declared keys is not the same as counting keys a model happened to write. Two
real failure modes make that difference decisive:

- A model that copies the Schema into its answer (`type`, `properties`, `required`, ...)
  produces the fragment with the *most* keys and the least data.
- A model that answers with `"name": ""` satisfies `type: string` exactly and says nothing.

So coverage counts only fields carrying a usable value, and keys the Schema never declared
are counted against the fragment.

## Parameters

### value

`any`

### walker

[`SchemaWalker`](../classes/SchemaWalker.md)

## Returns

`object`

### flags

> **flags**: [`RepairFlag`](../type-aliases/RepairFlag.md)[]

### score

> **score**: [`CandidateScore`](../interfaces/CandidateScore.md)
