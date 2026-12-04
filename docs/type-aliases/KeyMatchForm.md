[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / KeyMatchForm

# Type Alias: KeyMatchForm

> **KeyMatchForm** = `"case"` \| `"separators"`

Defined in: [types.ts:284](https://github.com/isdk/json-repair.js/blob/a406a5a01a7279b39d061b422322f7e88a4ce280/src/types.ts#L284)

A difference in how a declared property name is spelled that `keyMatching` may be told to
ignore. Named one at a time because a caller that owns a key grammar buys these separately:
a minimal contract may accept the Schema's display name while keeping case and separators
byte-exact, and `true` cannot say that.

- `case`: `USER-NAME` is `user-name`.
- `separators`: the written boundary between words is free, so `user_name`, `user-name` and
  `user name` are one name. camelCase writes that boundary as a letter-case change, so
  `userName` only collides with them when `case` is selected too - a boundary written as a
  case difference is invisible to a case-sensitive comparison.
