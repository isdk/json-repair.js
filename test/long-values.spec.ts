import { describe, expect, it } from 'vitest'

import { RepairParser, SchemaWalker, jsonRepairResult } from '../src/index.js'

/**
 * A value the strict JSON path could not close is captured greedily, and greedy capture asks
 * at every position whether a property boundary is ahead. That probe must not read the rest
 * of the document: a 100KB model output is a real size, and a CJK answer has no spaces to
 * break a run of text into short tokens, so an unbounded probe is quadratic exactly where the
 * library is most used.
 *
 * The thresholds below are deliberately loose - they are a regression fence (quadratic costs
 * seconds here), not a benchmark.
 */
const parse = async (input: string, options = {}) => {
  const walker = await SchemaWalker.create(undefined)
  return new RepairParser(walker, options).parse(input)
}

describe('long values stay linear', () => {
  it('captures a value that is one long whitespace-free run', async () => {
    const input = `{"t": "x${'A'.repeat(60000)}" tail, "y": 2020}`
    const at = performance.now()
    const value: any = await parse(input)
    const took = performance.now() - at
    expect(value.t).toContain('AAAA')
    expect(value.y).toBe(2020)
    expect(took).toBeLessThan(500)
  })

  it('captures a CJK value, which has no spaces to bound the probe', async () => {
    const zh =
      '本文提出了一种基于注意力机制的新方法，并在多个基准数据集上取得了最先进的结果，实验表明该方法显著优于现有基线'
    const input = `{"title": "综述", "summary": "关于"热点"的说明：${zh.repeat(
      2000
    )}","year": 2024}`
    const at = performance.now()
    const result = await jsonRepairResult(input, {
      type: 'object',
      properties: { summary: { type: 'string' } },
    })
    const took = performance.now() - at
    expect(result.value.summary.length).toBeGreaterThan(80000)
    expect(took).toBeLessThan(500)
  })

  it('captures a value holding one very long quoted run', async () => {
    const input = `{"t": "x" aa "BB${'B'.repeat(40000)}BB" cc, "y": 2020}`
    const at = performance.now()
    const value: any = await parse(input)
    const took = performance.now() - at
    expect(value.t).toContain('BBBB')
    expect(took).toBeLessThan(500)
  })

  it('reads a document of ordinary values in one pass', async () => {
    const body = Array.from(
      { length: 4000 },
      (_, i) => `{"title": "Paper ${i}", "year": 2024}`
    ).join(',\n')
    const at = performance.now()
    const result = await jsonRepairResult(`[${body.slice(0, -1)}]`, undefined)
    const took = performance.now() - at
    expect(result.value).toHaveLength(4000)
    expect(took).toBeLessThan(500)
  })
})

describe('the bounded probe still reads keys', () => {
  it('treats a long but ordinary key as the next property', async () => {
    const key =
      'a_really_quite_long_property_name_used_to_describe_the_field'.repeat(2)
    const value: any = await parse(`{"t": some text", "${key}": 7}`)
    expect(value[key]).toBe(7)
  })

  it('does not treat a bare token longer than any real key as a key', async () => {
    // The probe reads at most KEY_PROBE_MAX characters of a token. A "key" longer than that is
    // data the model wrote, not a property name, and stays inside the value.
    const key = 'k'.repeat(5000)
    const value: any = await parse(`{"t": some text", ${key}: 7}`)
    expect(value.t).toContain(key)
    expect(value[key]).toBeUndefined()
  })

  it('does not treat a quoted run longer than any real key as a key', async () => {
    const key = 'k'.repeat(5000)
    const value: any = await parse(`{"t": some text", "${key}": 7}`)
    expect(value.t).toContain(key)
    expect(value[key]).toBeUndefined()
  })
})
