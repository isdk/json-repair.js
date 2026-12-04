[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / looksLikeSchemaEcho

# Function: looksLikeSchemaEcho()

> **looksLikeSchemaEcho**(`fragment`): `boolean`

Defined in: [score.ts:107](https://github.com/isdk/json-repair.js/blob/3bc717ae3afc3542ac1294f0813b1f197cf6be19/src/score.ts#L107)

Whether the model reproduced the Schema instead of filling it in.

Given the fragment's text, Schema keywords are counted where they are written - the usual
place to look, because an echo is often swallowed by greedy capture on the way to the real
keys. Given a repaired value, its own keys are counted: a weaker signal (a document with
one real `items` field is not an echo), which is why one keyword is never enough here
either way. Anything else - a number, a string that is not text - is not an echo.

## Parameters

### fragment

`unknown`

## Returns

`boolean`
