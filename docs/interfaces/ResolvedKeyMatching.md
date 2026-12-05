[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / ResolvedKeyMatching

# Interface: ResolvedKeyMatching

Defined in: [options.ts:55](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/options.ts#L55)

What a `keyMatching` option resolves to. One place, so no reader of the option re-derives it.

## Properties

### aliases

> **aliases**: `Record`\<`string`, readonly `string`[]\>

Defined in: [options.ts:61](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/options.ts#L61)

Canonical declared name -> the other names the document may use for it.

***

### foldCase

> **foldCase**: `boolean`

Defined in: [options.ts:57](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/options.ts#L57)

The `case` form: compare without regard to letter case.

***

### matcher

> **matcher**: ((`key`, `properties`) => `string` \| `undefined`) \| `null`

Defined in: [options.ts:63](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/options.ts#L63)

A caller-supplied resolver; it decides itself and replaces the forms.

***

### separators

> **separators**: readonly `string`[] \| `null`

Defined in: [options.ts:59](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/options.ts#L59)

The separator characters in force, or `null` when the `separators` form is off.
