[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / RepairParser

# Class: RepairParser

Defined in: [parser.ts:8](https://github.com/isdk/json-repair.js/blob/8537b5b91d46e186c1eec523b332697e13eefcdf/src/parser.ts#L8)

A state-machine based parser that repairs and extracts structured data from broken JSON strings.
It uses a JSON Schema to guide the parsing process, especially for handling ambiguous or missing syntax.

## Constructors

### Constructor

> **new RepairParser**(`walker`, `options?`): `RepairParser`

Defined in: [parser.ts:21](https://github.com/isdk/json-repair.js/blob/8537b5b91d46e186c1eec523b332697e13eefcdf/src/parser.ts#L21)

Creates a new RepairParser instance.

#### Parameters

##### walker

[`SchemaWalker`](SchemaWalker.md)

An initialized SchemaWalker instance for Schema guidance.

##### options?

[`RepairOptions`](../interfaces/RepairOptions.md) = `{}`

Configuration options for the repair process.

#### Returns

`RepairParser`

## Accessors

### consumed

#### Get Signature

> **get** **consumed**(): `number`

Defined in: [parser.ts:34](https://github.com/isdk/json-repair.js/blob/8537b5b91d46e186c1eec523b332697e13eefcdf/src/parser.ts#L34)

Where the last [parse](#parse) call stopped, as an offset into the trimmed string the
parser worked on. Whatever follows it is not part of the document - the text a caller
needs when it wants to know what a repair left behind.

##### Returns

`number`

***

### remainder

#### Get Signature

> **get** **remainder**(): `string`

Defined in: [parser.ts:39](https://github.com/isdk/json-repair.js/blob/8537b5b91d46e186c1eec523b332697e13eefcdf/src/parser.ts#L39)

The text after the parsed document, as the parser saw it (see [consumed](#consumed)).

##### Returns

`string`

## Methods

### parse()

> **parse**(`input`): `any`

Defined in: [parser.ts:49](https://github.com/isdk/json-repair.js/blob/8537b5b91d46e186c1eec523b332697e13eefcdf/src/parser.ts#L49)

Parses the input string and returns the repaired JavaScript object.

#### Parameters

##### input

`string`

The potentially broken JSON string.

#### Returns

`any`

The parsed and repaired object.
