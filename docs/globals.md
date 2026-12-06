[**@isdk/json-repair**](README.md)

***

# @isdk/json-repair

A schema-guided JSON repair library specifically designed for LLM-generated outputs.

## Classes

- [RepairParser](classes/RepairParser.md)
- [SchemaWalker](classes/SchemaWalker.md)

## Interfaces

- [CandidateScore](interfaces/CandidateScore.md)
- [EmptyMember](interfaces/EmptyMember.md)
- [JsonCandidate](interfaces/JsonCandidate.md)
- [KeyMatchSpec](interfaces/KeyMatchSpec.md)
- [LocatedJson](interfaces/LocatedJson.md)
- [RepairOptions](interfaces/RepairOptions.md)
- [RepairResult](interfaces/RepairResult.md)
- [ResolvedKeyMatching](interfaces/ResolvedKeyMatching.md)
- [ValidationError](interfaces/ValidationError.md)

## Type Aliases

- [CommentStyle](type-aliases/CommentStyle.md)
- [EmptyValueMode](type-aliases/EmptyValueMode.md)
- [EscapeMode](type-aliases/EscapeMode.md)
- [JSONPath](type-aliases/JSONPath.md)
- [KeyMatchForm](type-aliases/KeyMatchForm.md)
- [LiteralDialect](type-aliases/LiteralDialect.md)
- [RepairFlag](type-aliases/RepairFlag.md)

## Variables

- [KEY\_SEPARATORS](variables/KEY_SEPARATORS.md)

## Functions

- [compareScores](functions/compareScores.md)
- [discardedText](functions/discardedText.md)
- [expectsArrayRoot](functions/expectsArrayRoot.md)
- [findImplicitRecordRegion](functions/findImplicitRecordRegion.md)
- [jsonRepair](functions/jsonRepair.md)
- [jsonRepairResult](functions/jsonRepairResult.md)
- [locateJsonCandidates](functions/locateJsonCandidates.md)
- [looksLikeSchemaEcho](functions/looksLikeSchemaEcho.md)
- [renderValidatorErrors](functions/renderValidatorErrors.md)
- [scoreCandidate](functions/scoreCandidate.md)
- [validateValue](functions/validateValue.md)
