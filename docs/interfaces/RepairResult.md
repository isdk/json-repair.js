[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / RepairResult

# Interface: RepairResult\<T\>

Defined in: [types.ts:365](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L365)

Everything a repair produced: the value, what was noticed about the input, what still
fails against the Schema, and what was discarded to get there.

## Type Parameters

### T

`T` = `any`

## Properties

### candidates

> **candidates**: [`JsonCandidate`](JsonCandidate.md)[]

Defined in: [types.ts:369](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L369)

***

### discarded

> **discarded**: `string`[]

Defined in: [types.ts:370](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L370)

***

### errors

> **errors**: [`ValidationError`](ValidationError.md)[]

Defined in: [types.ts:368](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L368)

***

### flags

> **flags**: [`RepairFlag`](../type-aliases/RepairFlag.md)[]

Defined in: [types.ts:367](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L367)

***

### value

> **value**: `T`

Defined in: [types.ts:366](https://github.com/isdk/json-repair.js/blob/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0/src/types.ts#L366)
