[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / discardedText

# Function: discardedText()

> **discardedText**(`text`, `chosen`, `others`): `object`

Defined in: [locate.ts:230](https://github.com/isdk/json-repair.js/blob/a406a5a01a7279b39d061b422322f7e88a4ce280/src/locate.ts#L230)

What the repair threw away around a chosen region: the prose between and around the JSON
regions (with offsets, so the caller can tell prefix from trailing chatter), and the
regions it did not pick. Reported separately from the flags because a caller that cannot
afford to lose content needs the text itself, not just a hint that something went.

## Parameters

### text

`string`

### chosen

[`LocatedJson`](../interfaces/LocatedJson.md)

### others

[`LocatedJson`](../interfaces/LocatedJson.md)[]

## Returns

`object`

### fragments

> **fragments**: `string`[]

### prose

> **prose**: `object`[]
