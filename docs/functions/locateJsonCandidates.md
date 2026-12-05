[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / locateJsonCandidates

# Function: locateJsonCandidates()

> **locateJsonCandidates**(`text`, `walker?`): [`LocatedJson`](../interfaces/LocatedJson.md)[]

Defined in: [locate.ts:52](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/locate.ts#L52)

## Parameters

### text

`string`

The text to scan, normally already trimmed by the caller.

### walker?

[`SchemaWalker`](../classes/SchemaWalker.md)

The Schema in play. It decides three things: whether adjacent sibling
records may be read as one array, where a record written without braces starts (a key only
the Schema can name), and nothing at all when no Schema is given.

## Returns

[`LocatedJson`](../interfaces/LocatedJson.md)[]

The regions in document order.
