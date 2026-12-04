[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / compareScores

# Function: compareScores()

> **compareScores**(`a`, `b`): `number`

Defined in: [score.ts:154](https://github.com/isdk/json-repair.js/blob/3bc717ae3afc3542ac1294f0813b1f197cf6be19/src/score.ts#L154)

Compare two scores the way [RepairOptions.onMultiple](../interfaces/RepairOptions.md#onmultiple) promises: fewer errors first, then
more `required` fields with real values, then more declared fields, then fewer keys that are
JSON Schema keywords - the signature of an answer built out of the Schema itself. An undeclared
key that is not a keyword is reported but not held against a fragment.

## Parameters

### a

[`CandidateScore`](../interfaces/CandidateScore.md)

### b

[`CandidateScore`](../interfaces/CandidateScore.md)

## Returns

`number`

a negative number when `a` should win, positive when `b` should.
