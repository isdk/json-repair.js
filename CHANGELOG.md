# Changelog

All notable changes to this project will be documented in this file. See [commit-and-tag-version](https://github.com/absolute-version/commit-and-tag-version) for commit guidelines.

## [0.1.3](https://github.com///compare/v0.1.2...v0.1.3) (2026-11-30)

### Features

* wire up keyMatching, additionalProperties and stringCaptureStrategy ([3aea142](https://github.com///commit/3aea14276d07fc71ad86f4d26d768f071b1ee21c))

### Bug Fixes

* honour Schema-declared types that the parser used to ignore ([bd99943](https://github.com///commit/bd999430e5a6ec831a040451c76463ff7791a09a))
* keep clean parses and recognize quoted keys containing whitespace ([fbe4973](https://github.com///commit/fbe49736f3862b38354f93edf3dee294dbc2ed1e))
* never touch the prototype chain and dereference a copy of the Schema ([681d40f](https://github.com///commit/681d40f72400a92a50431dd5576db64ef7f1073c))
* parse scientific notation and stop a number at the end of the literal ([49ac3f4](https://github.com///commit/49ac3f403ff4bd148e118dd8fa506af1f3eec264))
* recognise Schema-declared multi-word keys in unquoted documents ([59c6d36](https://github.com///commit/59c6d36037a5cf1865954685d9201a03bb3231c6))
* take the first numeric token when coercing a noisy number ([d3b5f1b](https://github.com///commit/d3b5f1be9194cc880aea62ac3cdbb40d14ed2d29))
* use hasOwnProperty.call for the duplicate-key check ([e575794](https://github.com///commit/e575794cf3a652c9a872ea13f965453a797ddef5))

## [0.1.2](https://github.com/isdk/json-repair.js/compare/v0.1.1...v0.1.2) (2026-01-30)


### Features

* support balanced delimiter tracking in greedy capture ([51ba9c9](https://github.com/isdk/json-repair.js/commit/51ba9c939ae687b9da4b8574f2af0af0f31a3c0e))

## 0.1.1 (2026-01-30)


### Features

* initial implementation of schema-guided json-repair with fuzzy matching and semantic coercion ([0b5c61d](https://github.com/isdk/json-repair.js/commit/0b5c61d4f059ddcdc6b47498f3bb4cfbb905409d))
* support JSON repair with missing or empty schema ([285873c](https://github.com/isdk/json-repair.js/commit/285873c5a6c2afa891c3cbea3296f13e2b11a4d0))
