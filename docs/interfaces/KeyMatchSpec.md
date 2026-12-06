[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / KeyMatchSpec

# Interface: KeyMatchSpec

Defined in: [types.ts:318](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L318)

`keyMatching` spelled out: the forms in force, which characters count as a separator, and
the alternative names the Schema declares under keywords this library does not read.

## Properties

### aliases?

> `optional` **aliases?**: `Record`\<`string`, readonly `string`[]\>

Defined in: [types.ts:328](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L328)

Canonical declared property name -> other names the document may use for it.

***

### forms?

> `optional` **forms?**: `boolean` \| readonly [`KeyMatchForm`](../type-aliases/KeyMatchForm.md)[]

Defined in: [types.ts:320](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L320)

Which spelling differences are not differences. `true` takes every form, `false`/`[]` none.

***

### separators?

> `optional` **separators?**: readonly `string`[]

Defined in: [types.ts:326](https://github.com/isdk/json-repair.js/blob/main/src/types.ts#L326)

The characters that count as a word separator when the `separators` form is on.
Default: [KEY\_SEPARATORS](../variables/KEY_SEPARATORS.md). A caller with its own separator set passes it, so the
same bytes resolve the same way in every channel it reads.
