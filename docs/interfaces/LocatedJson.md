[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / LocatedJson

# Interface: LocatedJson

Defined in: [types.ts:436](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L436)

A JSON region located inside a larger piece of text, given as offsets into that text so
the caller can line it up against what the model actually returned.

## Extended by

- [`JsonCandidate`](JsonCandidate.md)

## Properties

### end

> **end**: `number`

Defined in: [types.ts:438](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L438)

***

### flags

> **flags**: [`RepairFlag`](../type-aliases/RepairFlag.md)[]

Defined in: [types.ts:440](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L440)

***

### start

> **start**: `number`

Defined in: [types.ts:437](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L437)

***

### text

> **text**: `string`

Defined in: [types.ts:439](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L439)
