[**@isdk/json-repair**](../README.md)

***

[@isdk/json-repair](../globals.md) / RepairParser

# Class: RepairParser

Defined in: [parser.ts:41](https://github.com/isdk/json-repair.js/blob/main/src/parser.ts#L41)

A state-machine based parser that repairs and extracts structured data from broken JSON strings.
It uses a JSON Schema to guide the parsing process, especially for handling ambiguous or missing syntax.

## Constructors

### Constructor

> **new RepairParser**(`walker`, `options?`): `RepairParser`

Defined in: [parser.ts:65](https://github.com/isdk/json-repair.js/blob/main/src/parser.ts#L65)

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

Defined in: [parser.ts:88](https://github.com/isdk/json-repair.js/blob/main/src/parser.ts#L88)

Where the last [parse](#parse) call stopped, as an offset into the trimmed string the
parser worked on. Whatever follows it is not part of the document - the text a caller
needs when it wants to know what a repair left behind.

##### Returns

`number`

***

### droppedText

#### Get Signature

> **get** **droppedText**(): readonly `string`[]

Defined in: [parser.ts:93](https://github.com/isdk/json-repair.js/blob/main/src/parser.ts#L93)

The text the last [parse](#parse) call dropped as an unfinished fragment.

##### Returns

readonly `string`[]

***

### emptyMembers

#### Get Signature

> **get** **emptyMembers**(): readonly [`EmptyMember`](../interfaces/EmptyMember.md)[]

Defined in: [parser.ts:101](https://github.com/isdk/json-repair.js/blob/main/src/parser.ts#L101)

The members the last [parse](#parse) call named and left empty, in the order they were read.
See [EmptyMember](../interfaces/EmptyMember.md).

##### Returns

readonly [`EmptyMember`](../interfaces/EmptyMember.md)[]

***

### flags

#### Get Signature

> **get** **flags**(): `ReadonlySet`\<[`RepairFlag`](../type-aliases/RepairFlag.md)\>

Defined in: [parser.ts:106](https://github.com/isdk/json-repair.js/blob/main/src/parser.ts#L106)

How the last [parse](#parse) call read the document (see [RepairFlag](../type-aliases/RepairFlag.md)).

##### Returns

`ReadonlySet`\<[`RepairFlag`](../type-aliases/RepairFlag.md)\>

***

### remainder

#### Get Signature

> **get** **remainder**(): `string`

Defined in: [parser.ts:111](https://github.com/isdk/json-repair.js/blob/main/src/parser.ts#L111)

The text after the parsed document, as the parser saw it (see [consumed](#consumed)).

##### Returns

`string`

## Methods

### parse()

> **parse**(`input`): `any`

Defined in: [parser.ts:121](https://github.com/isdk/json-repair.js/blob/main/src/parser.ts#L121)

Parses the input string and returns the repaired JavaScript object.

#### Parameters

##### input

`string`

The potentially broken JSON string.

#### Returns

`any`

The parsed and repaired object.
