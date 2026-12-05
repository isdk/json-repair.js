[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / JsonCandidate

# Interface: JsonCandidate

Defined in: [types.ts:404](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/types.ts#L404)

A JSON fragment found in the input text, with the score it earned against the Schema.

## Extends

- [`LocatedJson`](LocatedJson.md)

## Properties

### end

> **end**: `number`

Defined in: [types.ts:396](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/types.ts#L396)

#### Inherited from

[`LocatedJson`](LocatedJson.md).[`end`](LocatedJson.md#end)

***

### flags

> **flags**: [`RepairFlag`](../type-aliases/RepairFlag.md)[]

Defined in: [types.ts:398](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/types.ts#L398)

#### Inherited from

[`LocatedJson`](LocatedJson.md).[`flags`](LocatedJson.md#flags)

***

### score

> **score**: [`CandidateScore`](CandidateScore.md)

Defined in: [types.ts:405](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/types.ts#L405)

***

### start

> **start**: `number`

Defined in: [types.ts:395](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/types.ts#L395)

#### Inherited from

[`LocatedJson`](LocatedJson.md).[`start`](LocatedJson.md#start)

***

### text

> **text**: `string`

Defined in: [types.ts:397](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/types.ts#L397)

#### Inherited from

[`LocatedJson`](LocatedJson.md).[`text`](LocatedJson.md#text)
