# @isdk/json-repair

> 【[English](./README.md)|中文】

---

一个强大的、基于 Schema 引导的 JSON 修复库，专为修复大语言模型 (LLM) 生成的“破碎” JSON 而设计。

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![npm version](https://badge.fury.io/js/@isdk%2Fjson-repair.svg)](https://www.npmjs.com/package/@isdk/json-repair)

## 🚀 为什么选择这个库？

LLM 生成的 JSON 经常包含语法错误或语义噪声。常见问题包括：

- 键或值缺少引号。
- 字符串内部引号未转义（例如 `"a"b"`）。
- 缺少逗号或结尾花括号。
- 值中混合了自然语言（例如 `"age": "大约 30 岁"`）。
- 隐式结构（例如数组中的对象缺少花括号）。

传统的 `json-repair` 库仅在语法层面打补丁。**@isdk/json-repair** 利用 **JSON Schema** 作为导航图，智能地解析、修复并将数据强制转换为符合规范的结构化对象。

## ✨ 核心特性

- **Schema 引导修复**：利用 Schema 解决歧义（例如通过判断冒号后面是否跟着 Schema 定义的 Key 来决定它是定界符还是字符串内容）。
- **贪婪字符串捕获**：智能捕获未加引号或破碎的字符串，直到遇到下一个合法的 Schema 键名。
- **平衡定界符追踪**：正确处理 DSL 风格字符串（如 `@func(a, b)`）内部嵌套在括号、方括号或花括号中的结构化符号（逗号、冒号等）。
- **“奇偶判定法”**：完美解决嵌套引号歧义（例如准确区分 `"A" OR "B"` 和 `"a"b"`）。
- **语义强制转换 (Coercion)**：
  - **枚举模糊匹配**：如果 Schema 定义了枚举，能将 `"Processing!"` 自动匹配为 `"processing"`。
  - **噪声数字提取**：能从 `"约 1,200.50 元"` 中提取出 `1200.5`。
  - **布尔值变体**：识别 `yes/no`、`on/off`、`1/0`、`确定/取消`、`是/否` 为布尔值。
  - **声明为 string 的值保持文本**：`{ Population: 12 }` 在 `{ type: 'string' }` 下得到 `"12"`；数字取自文档原文，所以 `{ id: 01234 }` 得到 `"01234"`。
- **隐式结构支持**：自动修复对象或数组中缺失的花括号。
- **转义保真的字符串**：解析器读到的字符串，解码结果与 `JSON.parse` 完全一致（`\n`、`\t`、`\/`、`\uXXXX`、代理对）；JSON5 风格的 `\xNN` 解码为它所指的字元；对不需要转义的字元做的多余转义会被拆包（`"\$10"` → `"$10"`）；凡是严格 JSON 会拒绝的转义，都会报 `invalid-escape`。当反斜杠是内容而不是转义时，用 `escapes` 声明。
- **稳当的属性边界**：带引号的键名可以含空格与标点（`"Official language": "Italian"`）；Schema 声明过的多词键名，即使文档里没加引号也能被识别；能完整解析的值不会被重新切分，因此合法 JSON 的产物与 `JSON.parse` 完全一致。
- **模糊键名匹配**：`user_name`、`userName`、`USER NAME` 都会归位到 Schema 声明的属性名，输出里用的就是声明的名字。
- **读懂 Schema 组合关键字**：`$ref` 与 `allOf` / `anyOf` / `oneOf` 会先被折叠到它们所描述的层级，再去遍历；所以写在分支里的类型和属性，照样触发强制转换、照样参与校验 —— `{ anyOf: [{ type: 'string' }] }` 会把 `12` 变成 `"12"`。
- **原型安全的输出**：`__proto__`、`constructor` 这类键名存为自身的普通属性，与 `JSON.parse` 的处理一致。
- **高性能**：支持复用 `SchemaWalker` 实例，适用于高吞吐量的批处理场景。

## 📦 安装

```bash
pnpm add @isdk/json-repair
```

`@apidevtools/json-schema-ref-parser` 会随之安装 —— 它是本包的 `$ref` 解析依赖，不是 peer 依赖，自己再钉一次只会多一份副本。

## 🛠 用法

### 1. Schema 引导修复 (推荐)

这是最强大的使用方式。提供 Schema 可以开启语义强制转换、贪婪捕获和更精准的歧义消除等高级特性。

```typescript
import { jsonRepair } from '@isdk/json-repair'

const schema = {
  type: 'object',
  properties: {
    query: { type: 'string' },
    status: { enum: ['success', 'error'] },
  },
}

const brokenJson = '{ query: "python" OR "js", status: Success! }'

const result = await jsonRepair(brokenJson, schema)
console.log(result)
// 输出: { query: '"python" OR "js"', status: 'success' }

// Schema 声明过的多词键名，即使文档里没加引号也能被识别。
const countrySchema = {
  type: 'object',
  properties: {
    Capital: { type: 'string' },
    'Official language': { type: 'string' },
  },
}

console.log(
  await jsonRepair(
    '{ Capital: Berlin, Official language: Italian }',
    countrySchema
  )
)
// 输出: { Capital: 'Berlin', 'Official language': 'Italian' }
```

### 2. 简单用法 (不使用 Schema)

对于基础的语法修复，你可以不提供 Schema：

```typescript
import { jsonRepair } from '@isdk/json-repair'

const result = await jsonRepair('{ name: 张三, age: 30 }')
console.log(result) // { name: '张三', age: 30 }

// 带引号的键名可以包含空格与标点；合法 JSON 会被原样保留。
const country = await jsonRepair(
  '{ "Capital": "Berlin", "Official language": "Italian" }'
)
console.log(country) // { Capital: 'Berlin', 'Official language': 'Italian' }
```

### 高级技巧：复用 SchemaWalker (批处理)

如果你需要使用相同的 Schema 处理大量数据，预解析 Schema 可以显著提升性能：

```typescript
import { jsonRepair, SchemaWalker } from '@isdk/json-repair'

// 与 Schema 本身相关的选项（`keyMatching`）属于 walker。
const walker = await SchemaWalker.create(mySchema, { keyMatching: true })

for (const item of brokenItems) {
  const result = await jsonRepair(item, walker)
  // ...
}
```

## 🧭 先定位 JSON 从哪里开始

模型的回复是文本，不是文档：JSON 外面套着围栏，前后还裹着句子。`jsonRepair` 先定位 JSON，
再修它：

````typescript
await jsonRepair('```json\n{ name: Ada }\n```', schema)
// { name: 'Ada' }   flags: ['markdown-fence', 'prose-prefix', 'trailing-chatter']
//                   discarded: ['```json', '```'] —— 围栏本身也算作文本

await jsonRepair('```json\n{ name: Ada }\n```\nHope this helps!', schema)
// 值与 flags 同上；那句话只是追加到 discarded 里 closing fence 的后面：
// discarded: ['```json', '```\nHope this helps!']

await jsonRepair('Here you go:\nname: Ada', schema)
// { name: 'Ada' }   flags: ['implicit-structure', 'prose-prefix']
````

- 定位扫描感知引号与括号配平，所以 `{ "code": "```json\n{}\n```" }` 的内容完好无损——
  而一个剥离围栏的正则会把 `{}` 交给你。
- 已经能解析的输入永远不会被重新定位，这正是「合法 JSON 与 `JSON.parse` 结果完全一致」的前提。
- 定位阶段丢掉的内容——包裹散文、围栏、落选片段——都会列在 `discarded` 里；`onDiscard: 'throw'` 会让任何有丢弃的修复直接失败，
  供丢不起内容的调用方使用。强制转换在值内部舍掉的文本则由 flag 报告，规则见[注意事项与歧义说明](#-注意事项与歧义说明)。

### 多个 JSON 片段

回复里常常有好几个 JSON 片段：草稿加最终答案、诱饵，或者 schema 期待数组时并排放着的若干条记录。
选哪一个由 schema 决定，所以这是度量而不是猜测。片段按下列顺序比较：

| 先比 | 再比 |
| --- | --- |
| schema 违规更少（`errors`） | `required` 字段里带真实值的更多（`""` 等于没有） |
| 声明字段里带真实值的更多 | 答案里复刻的 JSON Schema 关键字更少（`schemaEchoKeys`） |

打平时按位置裁决——**最后**一个优先，因为模型通常先推理再作答——并且以
`ambiguous-candidates` 上报，而不是悄悄替你做决定。`onMultiple` 可以改成 `'first'`、`'last'`
或 `'throw'`。没有 schema 时排序没有信息可用，于是退化为位置规则；如果这点对你的日志很重要，
请自己标注。

在 `array` schema 下并排摆放的记录（`{"name": "Noah"} {"name": "Ada"}`，或者连花括号都没有的
同样记录）会被读成「一个文档、两个元素」（`sibling-objects-merged`）——结构是声明过的，
这同样不是猜测。

### 审查修复结果：合法不等于正确

一个值可以完全满足 schema 却什么也没说：`"name": ""`、占位的电话号码、默认选中的第一个枚举项。
所以 `jsonRepairResult()` 在返回值之外，还把注意到的事情一起交给你：

```typescript
import { jsonRepairResult, renderValidatorErrors } from '@isdk/json-repair'

const { value, errors, flags, candidates, discarded, emptyMembers } =
  await jsonRepairResult(reply, schema)

flags
// ['markdown-fence', 'prose-prefix', 'empty-required']
errors
// [{ path: ['email'], message: 'missing required property' }]

renderValidatorErrors(errors, 6)
// - email: missing required property
```

`errors` 正是重试提示词需要的东西，`renderValidatorErrors` 把它压到小模型还跟得上的几行。
先修复，后重试：语法、类型、结构都由确定性代码解决，成本为零；第二次模型调用只该花在代码无从得知的地方——
一个格式正确但内容错误的答案。

重试也看不见占位符。`"name": ""` 满足 schema，让模型去修一个它并不存在的错误，它只会再写一遍，
所以修复过程自己会点名：`empty-required`（必填字符串留空）、`schema-echo-detected`（把 schema 原样抄回来当答案，抄得完全合法也会点名）、
`ambiguous-candidates`（两个片段同样合规）、`coerced-text-dropped`（强制转换保留了值的一部分，舍掉了它周围的文本）、`empty-value-created` / `empty-value-dropped`（模型点名却留空的字段，是被造出了值，还是被略去 —— 见 `emptyValue`）。修复过程做过的每个决定都在 `flags` 里（完整列表见 [API 文档](https://github.com/isdk/json-repair.js/blob/main/docs/type-aliases/RepairFlag.md) 里的 `RepairFlag`），
因此接受、重试还是换更大的模型，是依据证据决定，而不是因为“它解析成功了”。

`emptyMembers` 把同一份报告指向具体的位置。标记只说“某条规则生效了”，不说发生在哪；而一个面向整篇文档的开关，
也答不出需要逐字段回答的问题。这份列表把输入里每一个被留空的成员都列出位置 —— 用的就是构造答案时的那条路径
（`keyMatching` 也算：路径上是 Schema 声明的名字，也就是 `value` 里存的名字），并说明解析器是往里写了值，
还是文本在键名之后就用完了：

```typescript
const { value, emptyMembers } = await jsonRepairResult('{ S:, L: }', schema)
// value:        { S: '', L: '' }
// emptyMembers: [{ path: [], key: 'S', created: true }, { path: [], key: 'L', created: true }]
```

规则比 `emptyValue` 更细的调用方 —— 按声明类型逐字段决定空的形状 —— 可以在修复返回后自己把这些路径处理完。
这家库负责报告是哪些成员，把那个判断留给拿着 Schema 的一方。

## 🧭 属性边界是如何判定的

在修复一个值的过程中，解析器必须在每个位置上判断接下来的 `"foo":` 是**下一个属性**的起点，还是**当前值**的一部分。它分为两种模式：

1. **结构模式 (Structural mode)** —— 适用于刚刚由严格 JSON 路径解析成功的值（成对的 `"string"`、格式合法的数字、`true`/`false`/`null`）。
   此时任何“键形状 + `:`”都被视为下一个属性，**包括含空格或标点的引号键名**（如 `"Official language":`、`"a, b":`、`"a: b":`）。
   一次成功的严格解析**永远不会被丢弃**，这正是“合法 JSON 的产物与 `JSON.parse` 一致”这条不变量的来源。
2. **贪婪模式 (Greedy mode)** —— 适用于无法严格解析的值（无引号文本、内部引号未转义、`"A" OR "B"` 表达式、`@func(a="x, y")` 这类 DSL 片段）。
   - 如果 Schema 在当前层级声明了属性名，则**只在已声明的键名处断开**。仅仅是“看起来像键”的文本会留在值里：
     `{ "query": he said "hello there": loudly, "intent": "x" }` 会得到 `query = 'he said "hello there": loudly'`。
   - 如果当前层级没有任何声明的属性名（无 Schema、只有 `type: "object"` 没有 `properties`、或只写了 `additionalProperties`），则退回到“第一个键形状的 token 即结束值”。
   - **已声明**的键名还会被按字面量搜索，因此即使文档里没加引号、且键名内部含空格，它依然是断点（也是键）。通用键扫描器看不出裸的 `Official language:` 是一个键，而 Schema 能告诉你：
     `{ Capital: Berlin, Official language: Italian }` 会得到 `{ Capital: 'Berlin', 'Official language': 'Italian' }`。开启 `keyMatching` 后，已声明键名的分隔符与大小写变体（`user_name` 对应 `userName`）同样会结束一个值。

   将 `stringCaptureStrategy: 'conservative'` 可以让贪婪模式不管 Schema 声明与否，都在任意“键形状 + `:`”处结束（参见[修复选项](#-修复选项)）。

### 如何理解这套启发式

歧义的本质是信息缺失，而不是魔法：`{ "note": see "foo bar": baz here, "b": 2 }` 在没有 Schema 时无法判定，因为两种解读都说得通。解析器遵循的原则是：

- **能干净解析**的值会被信任；它后面的东西被当作结构。
- **本身已破碎**的值，只要 Schema 能给出真正的锚点，就尽量作为文本保留。
- Schema **声明过**的键名会被按字面量匹配，所以多词键名在文档里不加引号也能被识别；而 Schema 未声明的多词文本永远不会被当成键。
- 因此，**为当前层级声明 `properties` 是引导修复效果最显著的手段** —— 已声明的键名是贪婪捕获的断点，已声明的 `type`/`enum` 才能开启语义强制转换。
- 只要 Schema 在该层级声明了 `properties`（或 `type: 'object'`），该层级就被当作对象；因此省略 `type: 'object'` 也不会让无花括号的文档退化成标量。
- 如果值里可能合法地出现 `word:` 或 `"phrase":`，要么让模型输出正确转义的 JSON（严格解析直接胜出），要么在 Schema 里声明该层级的属性。
- 如果某个值在“看起来像键”的地方被截断，通常是你的 Schema 在该层级缺少 `properties` —— 补上后重试。

另一类歧义是模型写了一半的引号：`{"t": "The "Best" Paper", "y": 2020}`。默认 `unescapedQuotes: 'keep'`，值会保留文档里写的引号。`'declared'` 在“引号之后紧跟 schema 声明过的成员”的位置结束该值——被声明的成员就是锚点，边界于是是被读出来的，而不是猜出来的。`'lookahead'` 只凭文本形状套用同一规则，适用于没有 schema 的文档。

数字字面量支持科学计数法（`1e5`、`-2E2`），也容忍 LLM 常见的 `+5`、`.5`、`5.`。而 `1.2.3` 这种不完整的字面量会先作为字符串保留，再按 Schema 做强制转换。

反方向同样成立：Schema 声明 `type: 'string'` 时 `12` 会被转成 `"12"`；并且文本取自文档原文而非解析后的数字，所以前导零不会丢失（`{ id: 01234 }` → `"01234"`）。`null` 与对象/数组不会被转成字符串。

某层级的 `additionalProperties` 为 `false` 时 —— 无论它是 Schema 自己写的，还是由 `RepairOptions.additionalProperties` 代所有未声明它的层级补上的 —— 该层级未声明的键会被从结果里写掉而不是留在里面，这样严格 Schema 得到的就是符合它的值。被写掉的内容列入 `discarded` 并带 `undeclared-keys-dropped` 标记；完全没有声明属性名的自由层级不会被清空。

`patternProperties` 按形状而不是按名字描述键，修复把它当作它所声明的那样读取：被某个 pattern 覆盖的键，其值按该 pattern 背后的 Schema 做类型转换与校验；被覆盖的键不算 `additionalProperties` 眼中的多余键；匹配的键和声明过的属性名一样能成为贪婪捕获的断点。因此，唯一声明就是 `patternProperties` 的层级不算自由结构 —— 该处的 `additionalProperties: false` 确实会丢弃没有任何 pattern 覆盖的键。宿主引擎无法编译的 pattern（`(?i)` 这类旗标来自别的方言）不会算在文档头上：它覆盖所有键，但不为任何键定义类型。 两个 pattern 同时匹配一个键时，由先匹配到的那个定义其值 —— 用一个值同时满足多个 Schema 不是这个校验器会做的事。

### 转义是如何读取的

转义是解码，不是猜测：

| 文档里写的 | 值里的内容 |
| --- | --- |
| `"a\nb"`、`"\t"`、`"\/"` | 控制字元、`/` —— 与 `JSON.parse` 的结果完全一致 |
| `"café"`、`"\ud83d\ude00"` | `é`、`😀`；落单的代理项也留在 `JSON.parse` 会在的位置 |
| `"\xa0"`（JSON5 风格的十六进制转义） | 字元 U+00A0 |
| `"\$10"`、`"a\qb"`（给不需要转义的字元加了转义） | `$10`、`aqb` |
| `note: first line\nsecond`（被捕获的无引号值） | 按原文保留，反斜杠也在 —— 贪婪捕获不做解码 |

解码到此为止。文档里写下的 NBSP、零宽空格、弯引号都原样留在值里：改写它们是在改动模型的内容，而不是在修复它的语法。

凡是严格 JSON 会拒绝的转义，无论怎么处理，都会报 `invalid-escape`：值少了一个或多了一个反斜杠，
调用方有权知道。`escapes` 决定反斜杠在多大程度上被当成转义：

| `escapes` | `"\$10"` | `"C:\Users"` | `"C:\temp"` | `"\x41"` | `"a\nb"` |
| --- | --- | --- | --- | --- | --- |
| `'json5'`（默认） | `$10` | `C:Users` | `C:`、制表符、`emp` | `A` | 换行 |
| `'json'` | `\$10` | `C:\Users` | `C:`、制表符、`emp` | `\x41` | 换行 |
| `'raw'` | `\$10` | `C:\Users` | `C:\temp` | `\x41` | `\n` —— 两个字元 |

`'json'` 只修复它确定的语法，JSON 没有定义的转义一律按原文保留——这正是 markdown 与 LaTeX 训练出来的
模型习惯写的写法。`'raw'` 把每个反斜杠都当作内容，适用于值本身就是 Windows 路径、正则表达式或 LaTeX
的文档（`"C:\temp"` 是路径不是制表符，`"\frac{a}{b}"` 是命令不是换页符），代价也写得很清楚：值里不
再可能出现换行。

任何设置下反斜杠都仍然是结构性的——它始终是下一个字元留在字符串里的理由——所以这个选择不会改变值
在哪里结束。写坏了的十六进制转义（`"\xg"`、`"\uZZ"`）在任何设置下都不做解码，原样保留。

## ⚠️ 注意事项与歧义说明

- **“奇偶判定法”逻辑**：当字符串被引号包裹且内部包含引号时，我们会计算内部引号的数量。
  - 奇数个 (如 `"a"b"`)：认为外层是定界符 -> 结果 `a"b`。
  - 偶数个 (如 `"A" OR "B"`)：认为外层是内容的一部分 -> 结果 `"A" OR "B"`。
  - **局限性**：极少数极端模式如 `"a"b"c"` 可能仍存在歧义。
- **破碎值内部“看起来像键”的文本（无 Schema 引导时）**：当前层级没有声明任何属性名时，第一个键形状的 token 就会结束该值。
  因此无 Schema 的 `{ "note": see "foo bar": baz here, "b": 2 }` 会被读成 `{ note: 'see', 'foo bar': 'baz here', b: 2 }`。
  声明该层级的 `properties` 后，贪婪捕获只在真正的键名处断开，才能还原成 `{ note: 'see "foo bar": baz here', b: 2 }`（参见[如何理解这套启发式](#如何理解这套启发式)）。
- **未加引号的多词键名必须有声明。** `{ Capital: Berlin, Official language: Italian }` 能拆成两个属性，是因为 Schema 声明了 `Official language`。若文档里的带空格键名 _没有_ 声明，它就不是键：`{ Capital: Berlin, Official Lang: Italian }` 在默认的 `'aggressive'` 策略下会把整段都留在 `Capital` 里；改用 `'conservative'` 则会在空格处断开（`{ Capital: 'Berlin, Official', Lang: 'Italian' }`）。
- **值里重复出现已声明的键名时会被截断。** 声明过的键就是断点，所以 `{ summary: the Official language: Italian is wrong, Official language: Italian }` 会读成 `summary = 'the'`。如果值确实可能重复某个已声明的键名，就让模型给键加引号，或者换一个不会碰撞的属性名。
- **当作路径分隔符的反斜杠无法被认出来。** `{ "path": "C:\new\test" }` 里确实就是 `\n` 和 `\t` 两个转义，所以默认会读成 `C:`、换行、`ew`、制表符、`est`；只有 `"C:\\new\\test"` 才是 Windows 路径。没有任何修复器能区分两者，我们也不猜。可以选择的是反斜杠被当成转义的程度：`escapes: 'json'` 保留 JSON 没有定义的转义（`"C:\Users"` 仍是 `C:\Users`），`escapes: 'raw'` 保留每一个反斜杠——这是唯一能让 `C:\temp` 完整活下来的设置，代价是 `"\n"` 不再是换行。无论选哪个，`invalid-escape` 都会告诉你文档里有这种转义。
- **没有花括号的记录，其后的散文会被保留**：`Here you go:\nname: Ada\nHope this helps!` 会得到 `name = 'Ada\nHope this helps!'`。没有花括号的值只能在 schema 点名下一个键的地方切断——后面跟 `city:` 能切，后面是一句话则无从判断它是散文。
- **转成数字时，值在数字结束处被切断**：`{ "age": 30 more words }` 读作 `age = 30`——值只保留第一个合法的数字片段，周围的文本被舍掉，`约 1,200.50 元` 变 `1200.5` 靠的就是这一点。贪婪捕获也可能把值一路延伸到模型随后写的散文（`{ age: 30\n\nHope this helps!}`），所以舍掉了什么必须说明：一律标 `coerced-text-dropped`；当舍掉的文本读起来是一句话而不是一处单位时，它还进入 `RepairResult.discarded`（判据：三个词，或没有空格可数的 20 个字符——`Approx. USD` 不进，`Hope this helps!` 进）。
- **围栏与散文是被定位、被丢弃的**：JSON 外面的包裹文本会被丢掉，并列入 `RepairResult.discarded`。设为 `locate: false` 时，整个字符串被当成一个 JSON 文档——不做定位，定位这一步就不丢任何东西（强制转换舍掉一句话时仍会报告）。
- **嵌套超过 1000 层会停止解析。** 写到几千层的 `{"a": {"a": …` 是模型陷入循环，而不是值得读的文档；继续递归只会以栈溢出收场。解析器会闭合已经读到的部分，标记 `nesting-limited`，并把没读到的内容列在 `discarded` 里。

## ⚙️ 修复选项

`jsonRepair(input, schema, options)` 的第三个参数就是 `RepairOptions`：

| 选项 | 默认值 | 作用 |
| --- | --- | --- |
| `coerceTypes` | `true` | 按 Schema 声明的类型做强制转换：`"约 1,200.50 元"` → `1200.5`、`"yes"` → `true`、枚举内的 `"Processing!"` → `"processing"`、`type: 'string'` 下的 `12` → `"12"`（数字取自文档原文，故 `{ id: 01234 }` → `"01234"`）。`null` 与对象/数组不会被转成字符串。强制转换舍掉值周围的文本时会标 `coerced-text-dropped`；那段文本读起来是一句话而非单位时，还会列入 `discarded`。 |
| `keyMatching` | `false` | 把输入键名解析成 Schema 声明的属性名。`true` 选中全部形式，`user_name`、`userName`、`USER NAME` 均匹配 `userName`。`{ forms: [...] }` 逐个选择形式 —— `case`（`USERNAME` → `userName`）与 `separators`（`user_name` → `user name`；camelCase 把边界写成大小写变化，所以还要 `case`）—— `separators: [...]` 指定哪些字符算分隔符，`aliases: { 正式名: ['另一个名字'] }` 声明 Schema 写在本库不读的关键词下的拼写。也可以传 `(key, properties) => string \| undefined` 自定义映射（返回 `undefined` 则保留原键名）。命中后输出里的键名会被改写，该子树的类型转换也随之生效。选中某个形式同时决定贪婪捕获在哪里断开：Schema 声明了 `userName`，那么 `user_name:` 就会结束一个值。 |
| `additionalProperties` | `true` | 就是 JSON Schema 的同名关键字，作为所有未自行声明它的层级的默认值 —— 一个关键字，一条规则。`false` 丢弃该层级未声明的键，其文本列入 `discarded` 并带 `undeclared-keys-dropped` 标记；给一个 Schema（如 `{ type: 'string' }`）则成为这些未声明键的取值规则：保留其值，并按该 Schema 做类型转换与校验。层级自己声明的 `additionalProperties` 优先于默认值；未声明任何属性名的自由层级不会被清空。 |
| `stringCaptureStrategy` | `'aggressive'` | `'conservative'`：贪婪捕获在任意“键形状 + `:`”处结束，而不再只在 Schema 声明的键名处结束。代价是值更容易被截断，好处是一个破碎的值不会吞掉后面的一大片内容。 |
| `locate` | `true` | 是否先在文本里定位 JSON（围栏、散文、多个片段）。`false` 则把整个字符串当成一个 JSON 文档——即 0.1.x 之前的行为。两种情况下，本来就能解析的输入都不会被重新定位。 |
| `onMultiple` | `'best'` | 文本里有多个片段时如何取舍：`'best'` 按对 schema 的契合度排序取胜者（打平时取最后一个，并以 `ambiguous-candidates` 上报）；`'last'` / `'first'` 无视排序纯按位置；`'throw'` 直接拒绝输入，并附带各片段的评分。 |
| `onDiscard` | `'report'` | `'throw'`：只要修复过程中丢弃了散文、落选片段，或某个值吞下的一句话就直接失败；`'ignore'`：丢弃且不在 `RepairResult.discarded` 里列出。 |
| `wrapArrays` | `true` | schema 期待位于列表内部的记录是否按元素读取：数组 schema 下的 `{ name: Ada }` 会变成 `[{ name: 'Ada' }]`，并排书写的多条记录会成为该列表的元素。设为 `false` 则保留文档原样，代价是该记录的键不再按 `items` 解析（不再强制类型，值可能粘连）。 |
| `dangling` | `true` | 丢弃输出被截断时留下的键或分隔符（`{"a": 1, "b"` → `{ a: 1 }`），残片会列入 `discarded` 并带上 `dangling-dropped` 标记。设为 `false` 则把残片留在前面的字段里。丢弃不会中断解析：右花括号之后的那条记录仍会被读取，因此在声明了列表的 Schema 下，`{"a": 1, "b"} {"c": 2}` 会得到 `[{ a: 1 }, { c: 2 }]`；没有这条声明时两条记录是互相竞争的片段，失败的一方进入 `discarded` 而不是被合并进来。 |
| `emptyValue` | `'keep'` | 模型点名了、却没给值的字段，最后长成什么样：`'keep'` 写一个空值（`{ V: }` → `{ V: '' }`），`'drop'` 不写这个字段，`'null'` 写 JSON 的 null。`"V":`（同一个问题出现在文本末尾）也归它管 —— 那里 `'keep'` 会留下一个空无一物的键，而 `JSON.stringify` 会把它藏起来。它不碰模型自己写的 `""`，也绝不会为模型从未提到的键造出值。`dangling` 决定“输出没写完的字段”是否存在，本开关决定“存在却不含值的字段”长什么样。结果会带 `empty-value-created` 或 `empty-value-dropped` 标记；这样被丢弃的空字段不列入 `discarded`，因为它没带走任何内容。列表里被留空的元素是同一个问题的下一层：`[1,,3]` 会保留这个位置（它后面的元素不再前移），`'keep'` 与 `'null'` 下该位置放 `null`（元素没有“捕获到的文本”可留，而 `''` 与模型自己写的空串无法区分），`'drop'` 才把它移掉 —— 也就是这家库过去不做任何报告就默默完成的压缩。被它决定的成员都有名字：列表在 `RepairResult.emptyMembers` 里，路径就是 `value` 里存着它的那条 —— 本开关表达不了的逐字段规则，调用方因此可以自己收尾。 |
| `literals` | `true` | 哪些未加引号的裸 token 按另一种语言的字面量读取：`'python'`（`True`/`False`/`None`）、`'js'`（`undefined`）、`true` 两者都读、`false` 或 `[]` 都不读。该路径上 schema 声明了类型时以 schema 为准；加引号的 `"True"` 永远是字符串。 |
| `comments` | `false` | 成员之间会跳过哪些注释风格：`'line'`（`//`）、`'block'`（`/* */`，且必须闭合）、`'hash'`（`#`）、`true` 三者全开。字符串内部与裸 token 内部永远不会被识别为注释，因此任何设置下 `https://x` 与 `#123` 都安全；在应当出现值的位置（`:` 之后）也不会识别注释——那里的文本属于模型，可能带注释形状并落入值中；一旦如此，修复会以 `comment-in-value` 点名。 |
| `unescapedQuotes` | `'keep'` | 模型漏写引号时，引号值在哪里结束：`'declared'` 以引号之后 schema 声明过的成员作为锚点，`'lookahead'` 仅凭文本形状判断，`'keep'` 不做任何推断。 |
| `escapes` | `'json5'` | 反斜杠在多大程度上被当成转义：`'json5'` 解码 JSON 自己的转义加 `\xNN`，其余拆包（`"\$10"` → `$10`）；`'json'` 把 JSON 没有定义的转义按原文保留（`"C:\Users"` → `C:\Users`）；`'raw'` 完全不解码，路径、正则、LaTeX 得以完整保留，`"\n"` 则是两个字元。任何设置下反斜杠都仍是结构性的；严格 JSON 拒绝的转义都会报 `invalid-escape`。 |

```typescript
const schema = {
  type: 'object',
  properties: {
    userName: { type: 'string' },
    userAge: { type: 'number' },
  },
}

await jsonRepair('{ user_name: "Ada", user_age: "36" }', schema, {
  keyMatching: true,
  coerceTypes: true,
})
// { userName: 'Ada', userAge: 36 }

await jsonRepair('{ userName: "Ada", reasoning: "让我想想…" }', schema, {
  additionalProperties: false,
})
// { userName: 'Ada' }

// 一处声明，覆盖 Schema 未点名的一切键
await jsonRepair('{ userName: "Ada", score: "12" }', schema, {
  additionalProperties: { type: 'number' },
})
// { userName: 'Ada', score: 12 }

const querySchema = {
  type: 'object',
  properties: { query: { type: 'string' }, intent: { type: 'string' } },
}

await jsonRepair(
  '{ "query": he said "hello there": loudly, "intent": "x" }',
  querySchema,
  { stringCaptureStrategy: 'conservative' }
)
// { query: 'he said', 'hello there': 'loudly', intent: 'x' }
```

复用 walker 时，`keyMatching` 取自 `SchemaWalker.create()` 的选项；其余选项在每次 `jsonRepair()` 调用时读取。

## 📄 开源协议

MIT © Riceball LEE
