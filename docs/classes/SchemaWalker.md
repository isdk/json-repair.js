[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / SchemaWalker

# Class: SchemaWalker

Defined in: [walker/schema-walker.ts:25](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/walker/schema-walker.ts#L25)

Navigates through a JSON Schema based on a JSON Path.
Handles $ref resolution and provides type information for specific paths.

Before it is walked, the Schema is also flattened over the keywords that describe the same
value from another angle - `allOf`, `anyOf` and `oneOf` - so a type or a property declared
inside one of them is still seen at the level it describes.

## Accessors

### keyMatching

#### Get Signature

> **get** **keyMatching**(): [`ResolvedKeyMatching`](../interfaces/ResolvedKeyMatching.md)

Defined in: [walker/schema-walker.ts:453](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/walker/schema-walker.ts#L453)

The resolved `options.keyMatching` this walker was built with - the one place the option is
read. The parser asks for it rather than reading the option itself: `keyMatching` describes
how the Schema's names may be spelled, so a walker built with it (the documented way to
reuse a Schema) has to give the same answer to every reader, both the key lookup above and
the parser's scan for a declared key written across several words.

Cached: it does not change while this walker lives.

##### Returns

[`ResolvedKeyMatching`](../interfaces/ResolvedKeyMatching.md)

## Methods

### additionalPropertiesAt()

> **additionalPropertiesAt**(`path`): `unknown`

Defined in: [walker/schema-walker.ts:273](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/walker/schema-walker.ts#L273)

The `additionalProperties` value that applies at `path`: what the Schema says there, or
what [RepairOptions.additionalProperties](../interfaces/RepairOptions.md#additionalproperties) says for every level that does not.

Neither speaking means the JSON Schema default: any value is allowed.

#### Parameters

##### path

[`JSONPath`](../type-aliases/JSONPath.md)

#### Returns

`unknown`

***

### allowsProperty()

> **allowsProperty**(`path`, `key`): `boolean`

Defined in: [walker/schema-walker.ts:391](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/walker/schema-walker.ts#L391)

Whether the level at `path` may hold `key` at all: it is declared there, or the effective
[additionalPropertiesAt](#additionalpropertiesat) allows keys the Schema does not name.

A level that declares no property names is free-form: none of its keys is an "extra" one,
so `additionalProperties: false` never empties it. That is the one place the repair reads
the keyword more loosely than strict JSON Schema does, and it is deliberate - emptying a
`labels` or `metadata` map is destroying the answer, not tightening it.

#### Parameters

##### path

[`JSONPath`](../type-aliases/JSONPath.md)

##### key

`string`

#### Returns

`boolean`

***

### declaredPropertyNames()

> **declaredPropertyNames**(`path`): `string`[]

Defined in: [walker/schema-walker.ts:462](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/walker/schema-walker.ts#L462)

The property names the Schema declares at `path` (empty when the level is free-form).

#### Parameters

##### path

[`JSONPath`](../type-aliases/JSONPath.md)

#### Returns

`string`[]

***

### getExpectedTypes()

> **getExpectedTypes**(`path`, `key`): `string`[]

Defined in: [walker/schema-walker.ts:502](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/walker/schema-walker.ts#L502)

Gets the expected types for a specific property at a given path.

#### Parameters

##### path

[`JSONPath`](../type-aliases/JSONPath.md)

The current parent path.

##### key

`string`

The property key.

#### Returns

`string`[]

An array of expected type strings (e.g., ["string", "number"]).

***

### getSchemaForPath()

> **getSchemaForPath**(`path`): `any`

Defined in: [walker/schema-walker.ts:240](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/walker/schema-walker.ts#L240)

Retrieves the sub-schema for a given JSON path.

A key the Schema does not name is described by a `patternProperties` entry that matches it,
or by the level's effective `additionalProperties` when that is a Schema itself - which is
how one declaration covers a whole free-form map.

#### Parameters

##### path

[`JSONPath`](../type-aliases/JSONPath.md)

The path to navigate to.

#### Returns

`any`

The sub-schema at the specified path, or undefined if not found.

***

### hasDeclaredProperties()

> **hasDeclaredProperties**(`path`): `boolean`

Defined in: [walker/schema-walker.ts:490](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/walker/schema-walker.ts#L490)

Whether the Schema at the given path declares any property names at all.
Used to decide whether key matching can be strict or has to stay lenient.

`patternProperties` declares keys of another kind - see [hasKeyPatterns](#haskeypatterns).

#### Parameters

##### path

[`JSONPath`](../type-aliases/JSONPath.md)

The current parent path.

#### Returns

`boolean`

***

### hasKeyPatterns()

> **hasKeyPatterns**(`path`): `boolean`

Defined in: [walker/schema-walker.ts:334](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/walker/schema-walker.ts#L334)

Whether the level at `path` describes keys by shape at all.

#### Parameters

##### path

[`JSONPath`](../type-aliases/JSONPath.md)

#### Returns

`boolean`

***

### isDeclaredProperty()

> **isDeclaredProperty**(`path`, `key`): `boolean`

Defined in: [walker/schema-walker.ts:474](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/walker/schema-walker.ts#L474)

Whether a property name is explicitly declared in the Schema at the given path.

#### Parameters

##### path

[`JSONPath`](../type-aliases/JSONPath.md)

The current parent path.

##### key

`string`

The property key to check.

#### Returns

`boolean`

True only when `key` appears in the Schema `properties` of that path.

***

### isValidProperty()

> **isValidProperty**(`path`, `key`): `boolean`

Defined in: [walker/schema-walker.ts:370](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/walker/schema-walker.ts#L370)

Determines if a property key is valid for the given path according to the Schema.

#### Parameters

##### path

[`JSONPath`](../type-aliases/JSONPath.md)

The current parent path.

##### key

`string`

The property key to check.

#### Returns

`boolean`

True if the property is defined in the Schema or allowed by additionalProperties.

***

### matchesKeyPattern()

> **matchesKeyPattern**(`path`, `key`): `boolean`

Defined in: [walker/schema-walker.ts:325](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/walker/schema-walker.ts#L325)

Whether a `patternProperties` entry at `path` covers `key`, so it is not an extra one.

A pattern the host engine cannot compile covers every key and describes none: failing to
read the guard is no reason to call the document's key extra (and drop it under
`additionalProperties: false`), and no reason to invent a type for it either.

#### Parameters

##### path

[`JSONPath`](../type-aliases/JSONPath.md)

##### key

`string`

#### Returns

`boolean`

***

### matchProperty()

> **matchProperty**(`path`, `key`): `string` \| `null`

Defined in: [walker/schema-walker.ts:415](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/walker/schema-walker.ts#L415)

Resolves an incoming property name to the name declared by the Schema at `path`.

Without `keyMatching` this only accepts an exact declaration. The selected forms say what
may differ from it: `case` ignores letter case, `separators` ignores the word boundary
(`user_name` / `userName` / `USER NAME`), and `aliases` adds the alternative names the
Schema declares under a keyword this library does not read. A function matcher decides
itself and may return a name the Schema does not declare.

Besides renaming, the result is what makes a key a breakpoint for greedy string capture:
the parser calls this while deciding whether an upcoming `key:` ends the value in front of it.

#### Parameters

##### path

[`JSONPath`](../type-aliases/JSONPath.md)

The current parent path.

##### key

`string`

The property key found in the broken document.

#### Returns

`string` \| `null`

The canonical Schema property name, or `null` when nothing matches.

***

### patternSchemaFor()

> **patternSchemaFor**(`path`, `key`): `any`

Defined in: [walker/schema-walker.ts:305](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/walker/schema-walker.ts#L305)

The `patternProperties` Schema that names `key` at `path` - the first pattern it matches.

A pattern is a key the level describes by shape rather than by name, so it carries the same
three things a declared property does: what the value is, whether it fits, and whether the
key belongs here.

#### Parameters

##### path

[`JSONPath`](../type-aliases/JSONPath.md)

##### key

`string` \| `number`

#### Returns

`any`

***

### create()

> `static` **create**(`schema`, `options?`): `Promise`\<`SchemaWalker`\>

Defined in: [walker/schema-walker.ts:50](https://github.com/isdk/json-repair.js/blob/221f84487991c55805e229803df7a63bf055bb23/src/walker/schema-walker.ts#L50)

Static factory method to create a SchemaWalker instance.
Asynchronously dereferences the provided JSON Schema, then flattens its combinators.

The Schema is dereferenced on a deep copy: `$RefParser.dereference()` replaces every
`$ref` in place, which would otherwise rewrite the object the caller passed in. Both
that copy and the flattening stay inside the walker.

#### Parameters

##### schema

`any`

The JSON Schema object to walk.

##### options?

[`RepairOptions`](../interfaces/RepairOptions.md) = `{}`

Repair options that concern the Schema itself (`keyMatching`).

#### Returns

`Promise`\<`SchemaWalker`\>

A promise that resolves to a SchemaWalker instance.
