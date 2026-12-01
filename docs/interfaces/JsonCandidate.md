[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / JsonCandidate

# Interface: JsonCandidate

Defined in: [types.ts:349](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L349)

A JSON fragment found in the input text, with the score it earned against the Schema.

## Extends

- [`LocatedJson`](LocatedJson.md)

## Properties

### end

> **end**: `number`

Defined in: [types.ts:341](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L341)

#### Inherited from

[`LocatedJson`](LocatedJson.md).[`end`](LocatedJson.md#end)

***

### flags

> **flags**: [`RepairFlag`](../type-aliases/RepairFlag.md)[]

Defined in: [types.ts:343](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L343)

#### Inherited from

[`LocatedJson`](LocatedJson.md).[`flags`](LocatedJson.md#flags)

***

### score

> **score**: [`CandidateScore`](CandidateScore.md)

Defined in: [types.ts:350](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L350)

***

### start

> **start**: `number`

Defined in: [types.ts:340](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L340)

#### Inherited from

[`LocatedJson`](LocatedJson.md).[`start`](LocatedJson.md#start)

***

### text

> **text**: `string`

Defined in: [types.ts:342](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L342)

#### Inherited from

[`LocatedJson`](LocatedJson.md).[`text`](LocatedJson.md#text)
