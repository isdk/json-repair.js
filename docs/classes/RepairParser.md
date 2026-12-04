[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / RepairParser

# Class: RepairParser

Defined in: [parser.ts:40](https://github.com/isdk/json-repair.js/blob/a406a5a01a7279b39d061b422322f7e88a4ce280/src/parser.ts#L40)

A state-machine based parser that repairs and extracts structured data from broken JSON strings.
It uses a JSON Schema to guide the parsing process, especially for handling ambiguous or missing syntax.

## Constructors

### Constructor

> **new RepairParser**(`walker`, `options?`): `RepairParser`

Defined in: [parser.ts:62](https://github.com/isdk/json-repair.js/blob/a406a5a01a7279b39d061b422322f7e88a4ce280/src/parser.ts#L62)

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

Defined in: [parser.ts:85](https://github.com/isdk/json-repair.js/blob/a406a5a01a7279b39d061b422322f7e88a4ce280/src/parser.ts#L85)

Where the last [parse](#parse) call stopped, as an offset into the trimmed string the
parser worked on. Whatever follows it is not part of the document - the text a caller
needs when it wants to know what a repair left behind.

##### Returns

`number`

***

### droppedText

#### Get Signature

> **get** **droppedText**(): readonly `string`[]

Defined in: [parser.ts:90](https://github.com/isdk/json-repair.js/blob/a406a5a01a7279b39d061b422322f7e88a4ce280/src/parser.ts#L90)

The text the last [parse](#parse) call dropped as an unfinished fragment.

##### Returns

readonly `string`[]

***

### flags

#### Get Signature

> **get** **flags**(): `ReadonlySet`\<[`RepairFlag`](../type-aliases/RepairFlag.md)\>

Defined in: [parser.ts:95](https://github.com/isdk/json-repair.js/blob/a406a5a01a7279b39d061b422322f7e88a4ce280/src/parser.ts#L95)

How the last [parse](#parse) call read the document (see [RepairFlag](../type-aliases/RepairFlag.md)).

##### Returns

`ReadonlySet`\<[`RepairFlag`](../type-aliases/RepairFlag.md)\>

***

### remainder

#### Get Signature

> **get** **remainder**(): `string`

Defined in: [parser.ts:100](https://github.com/isdk/json-repair.js/blob/a406a5a01a7279b39d061b422322f7e88a4ce280/src/parser.ts#L100)

The text after the parsed document, as the parser saw it (see [consumed](#consumed)).

##### Returns

`string`

## Methods

### parse()

> **parse**(`input`): `any`

Defined in: [parser.ts:110](https://github.com/isdk/json-repair.js/blob/a406a5a01a7279b39d061b422322f7e88a4ce280/src/parser.ts#L110)

Parses the input string and returns the repaired JavaScript object.

#### Parameters

##### input

`string`

The potentially broken JSON string.

#### Returns

`any`

The parsed and repaired object.
