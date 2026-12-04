[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / RepairResult

# Interface: RepairResult\<T\>

Defined in: [types.ts:420](https://github.com/isdk/json-repair.js/blob/3bc717ae3afc3542ac1294f0813b1f197cf6be19/src/types.ts#L420)

Everything a repair produced: the value, what was noticed about the input, what still
fails against the Schema, and what was discarded to get there.

## Type Parameters

### T

`T` = `any`

## Properties

### candidates

> **candidates**: [`JsonCandidate`](JsonCandidate.md)[]

Defined in: [types.ts:424](https://github.com/isdk/json-repair.js/blob/3bc717ae3afc3542ac1294f0813b1f197cf6be19/src/types.ts#L424)

***

### discarded

> **discarded**: `string`[]

Defined in: [types.ts:425](https://github.com/isdk/json-repair.js/blob/3bc717ae3afc3542ac1294f0813b1f197cf6be19/src/types.ts#L425)

***

### errors

> **errors**: [`ValidationError`](ValidationError.md)[]

Defined in: [types.ts:423](https://github.com/isdk/json-repair.js/blob/3bc717ae3afc3542ac1294f0813b1f197cf6be19/src/types.ts#L423)

***

### flags

> **flags**: [`RepairFlag`](../type-aliases/RepairFlag.md)[]

Defined in: [types.ts:422](https://github.com/isdk/json-repair.js/blob/3bc717ae3afc3542ac1294f0813b1f197cf6be19/src/types.ts#L422)

***

### value

> **value**: `T`

Defined in: [types.ts:421](https://github.com/isdk/json-repair.js/blob/3bc717ae3afc3542ac1294f0813b1f197cf6be19/src/types.ts#L421)
