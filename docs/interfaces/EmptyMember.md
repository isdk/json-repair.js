[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / EmptyMember

# Interface: EmptyMember

Defined in: [types.ts:474](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L474)

A member the input named and left empty: where it lives, and whether the parse wrote a
value into it.

The parser records these rather than deciding what they should hold. The shape of an absent
value is the caller's call ([RepairOptions.emptyValue](RepairOptions.md#emptyvalue)), and the answer has to be
settled once the fragment has won - deciding it during parsing would change how rival
fragments score.

The list is what lets a caller settle the question per member. [RepairOptions.emptyValue](RepairOptions.md#emptyvalue)
is one setting for the whole document, so a policy that asks what the **declared type**
implies (`string` -> `""`, `array` -> `[]`, a type with no empty shape -> nothing) can only be
answered by the party holding the Schema - and only with the paths this reports. This library
settles the shapes it can state, names which members it settled, and leaves the argument over
the rest where it belongs.

## Properties

### created

> **created**: `boolean`

Defined in: [types.ts:490](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L490)

Whether a value was written into the member (`V:` closed by `}` gives `''`, so `true`) or
whether the input simply ran out behind the key (`{"V":` leaves a key with nothing behind
it, so `false`). An empty list element counts as written: the position itself is something
the repair made.

***

### key

> **key**: `string` \| `number`

Defined in: [types.ts:483](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L483)

The member's name: the key a level declares, or the index of a list element. A key is the
canonical name the Schema declared, not the spelling in the document - which is what the
answer holds too, so a `keyMatching` match leaves the path resolvable in
[RepairResult.value](RepairResult.md#value).

***

### path

> **path**: [`JSONPath`](../type-aliases/JSONPath.md)

Defined in: [types.ts:476](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L476)

The path of the object holding the member, as the Schema sees it.
