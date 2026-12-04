[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / KEY\_SEPARATORS

# Variable: KEY\_SEPARATORS

> `const` **KEY\_SEPARATORS**: readonly `string`[]

Defined in: [options.ts:44](https://github.com/isdk/json-repair.js/blob/a406a5a01a7279b39d061b422322f7e88a4ce280/src/options.ts#L44)

The characters that count as a word separator when the `separators` form is on.
camelCase is not in this list: it writes the boundary as a letter-case change, which only a
case-folding comparison can see - see [KeyMatchForm](../type-aliases/KeyMatchForm.md).
