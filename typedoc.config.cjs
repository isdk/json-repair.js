/** @type {import('typedoc').TypeDocOptions} */
module.exports = {
  entryPoints: ['./src/index.ts'],
  // 文档同样走 release 配置，避免把测试文件算进 program
  tsconfig: './tsconfig.release.json',
  // 固定源码链接的 revision；留空则 TypeDoc 用 `git rev-parse HEAD`，
  // 每次 commit 都会重写整个 docs，永远提交不完。
  gitRevision: 'main',
  externalSymbolLinkMappings: {
    'events-ex': { EventEmitter: '#' },
  },
}
