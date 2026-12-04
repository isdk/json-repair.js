[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / findImplicitRecordRegion

# Function: findImplicitRecordRegion()

> **findImplicitRecordRegion**(`text`, `walker`): [`LocatedJson`](../interfaces/LocatedJson.md) \| `undefined`

Defined in: [locate.ts:85](https://github.com/isdk/json-repair.js/blob/3bc717ae3afc3542ac1294f0813b1f197cf6be19/src/locate.ts#L85)

Where a record that has no braces at all starts, when prose sits in front of it:
`Here you go:\nname: Noah, age: 30`. The only thing that can tell `name` is a key rather
than part of a sentence is the Schema declaring it, so the Schema supplies the offset.

## Parameters

### text

`string`

### walker

[`SchemaWalker`](../classes/SchemaWalker.md)

## Returns

[`LocatedJson`](../interfaces/LocatedJson.md) \| `undefined`

A region running from the first declared key to the end of the text, or
`undefined` when the text names none of them.
