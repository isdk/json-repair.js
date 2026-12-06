[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / JsonCandidate

# Interface: JsonCandidate

Defined in: [types.ts:446](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L446)

A JSON fragment found in the input text, with the score it earned against the Schema.

## Extends

- [`LocatedJson`](LocatedJson.md)

## Properties

### end

> **end**: `number`

Defined in: [types.ts:438](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L438)

#### Inherited from

[`LocatedJson`](LocatedJson.md).[`end`](LocatedJson.md#end)

***

### flags

> **flags**: [`RepairFlag`](../type-aliases/RepairFlag.md)[]

Defined in: [types.ts:440](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L440)

#### Inherited from

[`LocatedJson`](LocatedJson.md).[`flags`](LocatedJson.md#flags)

***

### score

> **score**: [`CandidateScore`](CandidateScore.md)

Defined in: [types.ts:447](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L447)

***

### start

> **start**: `number`

Defined in: [types.ts:437](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L437)

#### Inherited from

[`LocatedJson`](LocatedJson.md).[`start`](LocatedJson.md#start)

***

### text

> **text**: `string`

Defined in: [types.ts:439](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L439)

#### Inherited from

[`LocatedJson`](LocatedJson.md).[`text`](LocatedJson.md#text)
