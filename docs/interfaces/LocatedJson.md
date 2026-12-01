[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / LocatedJson

# Interface: LocatedJson

Defined in: [types.ts:339](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L339)

A JSON region located inside a larger piece of text, given as offsets into that text so
the caller can line it up against what the model actually returned.

## Extended by

- [`JsonCandidate`](JsonCandidate.md)

## Properties

### end

> **end**: `number`

Defined in: [types.ts:341](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L341)

***

### flags

> **flags**: [`RepairFlag`](../type-aliases/RepairFlag.md)[]

Defined in: [types.ts:343](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L343)

***

### start

> **start**: `number`

Defined in: [types.ts:340](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L340)

***

### text

> **text**: `string`

Defined in: [types.ts:342](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L342)
