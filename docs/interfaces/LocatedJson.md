[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / LocatedJson

# Interface: LocatedJson

Defined in: [types.ts:394](https://github.com/isdk/json-repair.js/blob/a406a5a01a7279b39d061b422322f7e88a4ce280/src/types.ts#L394)

A JSON region located inside a larger piece of text, given as offsets into that text so
the caller can line it up against what the model actually returned.

## Extended by

- [`JsonCandidate`](JsonCandidate.md)

## Properties

### end

> **end**: `number`

Defined in: [types.ts:396](https://github.com/isdk/json-repair.js/blob/a406a5a01a7279b39d061b422322f7e88a4ce280/src/types.ts#L396)

***

### flags

> **flags**: [`RepairFlag`](../type-aliases/RepairFlag.md)[]

Defined in: [types.ts:398](https://github.com/isdk/json-repair.js/blob/a406a5a01a7279b39d061b422322f7e88a4ce280/src/types.ts#L398)

***

### start

> **start**: `number`

Defined in: [types.ts:395](https://github.com/isdk/json-repair.js/blob/a406a5a01a7279b39d061b422322f7e88a4ce280/src/types.ts#L395)

***

### text

> **text**: `string`

Defined in: [types.ts:397](https://github.com/isdk/json-repair.js/blob/a406a5a01a7279b39d061b422322f7e88a4ce280/src/types.ts#L397)
