[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / SchemaWalker

# Class: SchemaWalker

Defined in: [walker/schema-walker.ts:9](https://github.com/isdk/json-repair.js/blob/8537b5b91d46e186c1eec523b332697e13eefcdf/src/walker/schema-walker.ts#L9)

Navigates through a JSON Schema based on a JSON Path.
Handles $ref resolution and provides type information for specific paths.

## Methods

### declaredPropertyNames()

> **declaredPropertyNames**(`path`): `string`[]

Defined in: [walker/schema-walker.ts:130](https://github.com/isdk/json-repair.js/blob/8537b5b91d46e186c1eec523b332697e13eefcdf/src/walker/schema-walker.ts#L130)

The property names the Schema declares at `path` (empty when the level is free-form).

#### Parameters

##### path

[`JSONPath`](../type-aliases/JSONPath.md)

#### Returns

`string`[]

***

### getExpectedTypes()

> **getExpectedTypes**(`path`, `key`): `string`[]

Defined in: [walker/schema-walker.ts:176](https://github.com/isdk/json-repair.js/blob/8537b5b91d46e186c1eec523b332697e13eefcdf/src/walker/schema-walker.ts#L176)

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

Defined in: [walker/schema-walker.ts:48](https://github.com/isdk/json-repair.js/blob/8537b5b91d46e186c1eec523b332697e13eefcdf/src/walker/schema-walker.ts#L48)

Retrieves the sub-schema for a given JSON path.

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

Defined in: [walker/schema-walker.ts:164](https://github.com/isdk/json-repair.js/blob/8537b5b91d46e186c1eec523b332697e13eefcdf/src/walker/schema-walker.ts#L164)

Whether the Schema at the given path declares any property names at all.
Used to decide whether key matching can be strict or has to stay lenient.

#### Parameters

##### path

[`JSONPath`](../type-aliases/JSONPath.md)

The current parent path.

#### Returns

`boolean`

***

### isDeclaredProperty()

> **isDeclaredProperty**(`path`, `key`): `boolean`

Defined in: [walker/schema-walker.ts:150](https://github.com/isdk/json-repair.js/blob/8537b5b91d46e186c1eec523b332697e13eefcdf/src/walker/schema-walker.ts#L150)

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

Defined in: [walker/schema-walker.ts:75](https://github.com/isdk/json-repair.js/blob/8537b5b91d46e186c1eec523b332697e13eefcdf/src/walker/schema-walker.ts#L75)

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

### matchProperty()

> **matchProperty**(`path`, `key`): `string` \| `null`

Defined in: [walker/schema-walker.ts:108](https://github.com/isdk/json-repair.js/blob/8537b5b91d46e186c1eec523b332697e13eefcdf/src/walker/schema-walker.ts#L108)

Resolves an incoming property name to the name declared by the Schema at `path`.

Without `keyMatching` this only accepts an exact declaration. With `keyMatching: true`
the comparison ignores case and the separators used by the two common naming styles
(`user_name` / `userName` / `USER NAME`). A function matcher decides itself and may
return a name the Schema does not declare.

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

### create()

> `static` **create**(`schema`, `options?`): `Promise`\<`SchemaWalker`\>

Defined in: [walker/schema-walker.ts:30](https://github.com/isdk/json-repair.js/blob/8537b5b91d46e186c1eec523b332697e13eefcdf/src/walker/schema-walker.ts#L30)

Static factory method to create a SchemaWalker instance.
Asynchronously dereferences the provided JSON Schema.

The Schema is dereferenced on a deep copy: `$RefParser.dereference()` replaces every
`$ref` in place, which would otherwise rewrite the object the caller passed in.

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
