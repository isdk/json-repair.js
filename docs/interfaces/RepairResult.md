[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / RepairResult

# Interface: RepairResult\<T\>

Defined in: [types.ts:497](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L497)

Everything a repair produced: the value, what was noticed about the input, what still
fails against the Schema, what was discarded to get there, and which members it settled.

## Type Parameters

### T

`T` = `any`

## Properties

### candidates

> **candidates**: [`JsonCandidate`](JsonCandidate.md)[]

Defined in: [types.ts:501](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L501)

***

### discarded

> **discarded**: `string`[]

Defined in: [types.ts:502](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L502)

***

### emptyMembers

> **emptyMembers**: [`EmptyMember`](EmptyMember.md)[]

Defined in: [types.ts:515](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L515)

The members the input named and left empty, in the order they were read (see
[EmptyMember](EmptyMember.md)). `flags` reports `empty-value-created` / `empty-value-dropped` without
saying where, which is enough to notice the decision and not enough to act on it; this is
the where.

It describes the parse, not the policy: the members are named whichever way
[RepairOptions.emptyValue](RepairOptions.md#emptyvalue) settled them, and a member `'drop'` removed from `value` is
still listed - at the position the parse wrote, so replaying them walks back to front, as
the settling does. Only the fragment that won is listed. A `created: false` entry names a
key the text ran out behind, which under `'keep'` is present in `value` and holds nothing.

***

### errors

> **errors**: [`ValidationError`](ValidationError.md)[]

Defined in: [types.ts:500](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L500)

***

### flags

> **flags**: [`RepairFlag`](../type-aliases/RepairFlag.md)[]

Defined in: [types.ts:499](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L499)

***

### value

> **value**: `T`

Defined in: [types.ts:498](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L498)
