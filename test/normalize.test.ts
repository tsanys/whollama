import { describe, it, expect } from 'vitest'
import {
  normalizeBenchmarkScores,
  normalizeLiveBenchScores,
} from '../src/benchmarks/normalize.js'

describe('benchmark normalization prototype safety', () => {
  it('drops __proto__ entries from livebench maps', () => {
    const normalized = normalizeLiveBenchScores(
      new Map<string, number>([
        ['__proto__', 88],
        ['qwen3 14b', 50],
      ]),
      '2026-11-06',
    )
    expect(Object.keys(normalized)).toEqual(['qwen3 14b'])
    expect(Object.hasOwn(normalized, '__proto__')).toBe(false)
    expect(Object.getPrototypeOf(normalized)).toBe(Object.prototype)
    expect(normalized['qwen3 14b'].score).toBe(50)
  })

  it('drops __proto__, constructor, and prototype keys from cached scores', () => {
    const raw = JSON.parse(
      JSON.stringify({
        '__proto__': {
          score: 90,
          tier: 'direct',
          sources: { livebench: 90 },
          last_updated: '2026-01-01T00:00:00.000Z',
        },
        'constructor': {
          score: 80,
          tier: 'direct',
          sources: { livebench: 80 },
          last_updated: '2026-01-01T00:00:00.000Z',
        },
        'prototype': {
          score: 70,
          tier: 'direct',
          sources: { livebench: 70 },
          last_updated: '2026-01-01T00:00:00.000Z',
        },
        'qwen3 14b': {
          score: 60,
          tier: 'direct',
          sources: { livebench: 60 },
          source_dates: { livebench: '2026-11-06' },
          last_updated: '2026-01-01T00:00:00.000Z',
        },
      }),
    )
    const normalized = normalizeBenchmarkScores(raw)
    expect(Object.keys(normalized)).toEqual(['qwen3 14b'])
    expect(normalized['qwen3 14b'].normalization_status).toBe('primary-source')
    expect(Object.getPrototypeOf(normalized)).toBe(Object.prototype)
    expect(({} as Record<string, unknown>).score).toBeUndefined()
  })
})
