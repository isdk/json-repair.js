# Changelog

All notable changes to this project will be documented in this file. See [commit-and-tag-version](https://github.com/absolute-version/commit-and-tag-version) for commit guidelines.

## [0.3.1](///compare/v0.3.0...v0.3.1) (2026-12-06)

### Features

* **options:** state how a member the model left empty comes out 7653408, closes #3
* **result:** name the members the repair settled 370ef0b, closes #6, references #6

### Bug Fixes

* **parser:** keep the position of an element the list left empty f70af68, closes #4, references #3
* **parser:** read a run of separators as one separator a07d104, closes #5
* **pkg:** stop the release flow from churning generated docs cb19290

## [0.3.0](///compare/v0.2.0...v0.3.0) (2026-12-04)

### ⚠ BREAKING CHANGES

* **options:** RepairOptions.additionalProperties no longer takes 'keep' |
  'remove'. A Schema stating `additionalProperties: false` now drops undeclared
  keys (listed in `discarded`, flagged `undeclared-keys-dropped`) instead of
  keeping them and reporting a validation error. Migrate
  `additionalProperties: 'remove'` to `false`, and `'keep'` to omitting the
  option.

### Features

* **key-matching:** name the forms a key may vary by a8106c4
* **options:** make additionalProperties the JSON Schema keyword itself ee52b9a
* **walker:** read patternProperties as a declaration of keys 84b6779

### Bug Fixes

* **key-matching:** read the key forms from the walker that owns them 7ad76f7
* **parser:** match JSON's own literals as whole tokens dcc2a9b
* **pkg:** keep the generated docs in the repository, out of the package 44ee6f9
* **pkg:** name one repository, and ship the changelog bd11cdb
* **walker:** read what a combinator declares about a level 2d6220a

## [0.2.0](https://github.com/isdk/json-repair.js/compare/v0.1.3...v0.2.0) (2026-12-01)

### ⚠ BREAKING CHANGES

* `jsonRepair` now locates the JSON inside the input by default
  (opt out with `locate: false`), and a record the Schema expects inside a list is
  read as one item (opt out with `wrapArrays: false`).

### Features

* locate JSON inside LLM output, rank fragments, report diagnostics ([508b580](https://github.com/isdk/json-repair.js/commit/508b580b60dfb0efb5c7823ee23bdbb2d6760bf3))
* **parser:** name a comment that ended up inside a value ([5f3d3d7](https://github.com/isdk/json-repair.js/commit/5f3d3d7d594b58abccc2ea6ecb8f9723d8fa2e77))
* **parser:** read bare tokens as the literal the model meant ([9fe502e](https://github.com/isdk/json-repair.js/commit/9fe502e159341d3871cdf357267e46b631875354))
* **parser:** report an escape strict JSON rejects, and set how far it is trusted ([947d570](https://github.com/isdk/json-repair.js/commit/947d570e73e21644d866a2edae3ed443fd6f670b))
* **parser:** report the text a number coercion gives up ([8a4b9f6](https://github.com/isdk/json-repair.js/commit/8a4b9f675fcc9cc7f5a0ac8155464db0ddead2c0))
* **parser:** say where a quoted value ends when its quote was left open ([f28938c](https://github.com/isdk/json-repair.js/commit/f28938c83b3088ab669e3c0af3a0272e99c42404))
* **parser:** skip the comments a model adds between members ([7706b49](https://github.com/isdk/json-repair.js/commit/7706b49483f99602275719ad07355392389bfe06))

### Bug Fixes

* **cache:** bound the compiled key patterns ([cdd1927](https://github.com/isdk/json-repair.js/commit/cdd19273199060a8ee22c01d8f570d981895a7eb))
* decode JSON string escapes exactly like JSON.parse ([4fa74fd](https://github.com/isdk/json-repair.js/commit/4fa74fd354f0d5b230300897ed62a0473c247a4c))
* **parser:** a URL scheme or a path is not a property key ([27e0843](https://github.com/isdk/json-repair.js/commit/27e08430493558f329ac09469544d85b850cda52))
* **parser:** end the document where the output was cut off ([854d8cd](https://github.com/isdk/json-repair.js/commit/854d8cd201adc0d8dd6b63cd53d11734d020d2ae))
* **parser:** finish what a heuristic starts without damaging the rest ([975b505](https://github.com/isdk/json-repair.js/commit/975b5058210888c1fb8dae24668180a634239819))
* **parser:** keep the boundary probe from re-reading the value ([290439c](https://github.com/isdk/json-repair.js/commit/290439cb9a1430c797494be8b5e5234177472b8d))
* **parser:** stop at a nesting limit instead of overflowing the stack ([f66f069](https://github.com/isdk/json-repair.js/commit/f66f069e3699212f03d9327af89880a82ef7f56a))
* **validate:** compare a listed value by content, in const and enum alike ([5923b17](https://github.com/isdk/json-repair.js/commit/5923b1750e0225a76f0e391961ea9f4d4eb3907a))
* **validate:** match an enum entry by value, not by its string form ([b0280a9](https://github.com/isdk/json-repair.js/commit/b0280a94f2e1ff56ada9f5005543edd8ec76323e))
* **walker:** import the ref parser by name so require() can load it ([eaaa867](https://github.com/isdk/json-repair.js/commit/eaaa867aa1a267b87104dfff15b41510ad922c31))

## [0.1.3](https://github.com/isdk/json-repair.js/compare/v0.1.2...v0.1.3) (2026-11-30)

### Features

* wire up keyMatching, additionalProperties and stringCaptureStrategy ([3aea142](https://github.com/isdk/json-repair.js/commit/3aea14276d07fc71ad86f4d26d768f071b1ee21c))

### Bug Fixes

* honour Schema-declared types that the parser used to ignore ([bd99943](https://github.com/isdk/json-repair.js/commit/bd999430e5a6ec831a040451c76463ff7791a09a))
* keep clean parses and recognize quoted keys containing whitespace ([fbe4973](https://github.com/isdk/json-repair.js/commit/fbe49736f3862b38354f93edf3dee294dbc2ed1e))
* never touch the prototype chain and dereference a copy of the Schema ([681d40f](https://github.com/isdk/json-repair.js/commit/681d40f72400a92a50431dd5576db64ef7f1073c))
* parse scientific notation and stop a number at the end of the literal ([49ac3f4](https://github.com/isdk/json-repair.js/commit/49ac3f403ff4bd148e118dd8fa506af1f3eec264))
* recognise Schema-declared multi-word keys in unquoted documents ([59c6d36](https://github.com/isdk/json-repair.js/commit/59c6d36037a5cf1865954685d9201a03bb3231c6))
* take the first numeric token when coercing a noisy number ([d3b5f1b](https://github.com/isdk/json-repair.js/commit/d3b5f1be9194cc880aea62ac3cdbb40d14ed2d29))
* use hasOwnProperty.call for the duplicate-key check ([e575794](https://github.com/isdk/json-repair.js/commit/e575794cf3a652c9a872ea13f965453a797ddef5))

## [0.1.2](https://github.com/isdk/json-repair.js/compare/v0.1.1...v0.1.2) (2026-01-30)


### Features

* support balanced delimiter tracking in greedy capture ([51ba9c9](https://github.com/isdk/json-repair.js/commit/51ba9c939ae687b9da4b8574f2af0af0f31a3c0e))

## 0.1.1 (2026-01-30)


### Features

* initial implementation of schema-guided json-repair with fuzzy matching and semantic coercion ([0b5c61d](https://github.com/isdk/json-repair.js/commit/0b5c61d4f059ddcdc6b47498f3bb4cfbb905409d))
* support JSON repair with missing or empty schema ([285873c](https://github.com/isdk/json-repair.js/commit/285873c5a6c2afa891c3cbea3296f13e2b11a4d0))
