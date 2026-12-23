import { describe, it, expect, vi, afterEach, beforeAll, afterAll } from 'vitest'
import { tmpdir } from 'os'
import { join } from 'path'
import { mkdtempSync, rmSync } from 'fs'
import { tpsFromEval, calibrationRatio, listLocalModels, runBench, readCalibration, writeCalibration } from '../src/bench/runner.js'
import { scoreModel } from '../src/scorer/composite.js'
import { scoreModels } from '../src/scorer/index.js'
import type { HardwareInfo } from '../src/hardware/types.js'
import type { OllamaModel } from '../src/catalog/types.js'

const hw: HardwareInfo = {
  gpu: { name: 'M1 Pro', vendor: 'apple', vram_gb: 16, bandwidth_gbps: 200, unified: true },
  cpu: { model: 'Apple M1 Pro', cores: 8 },
  ram_gb: 16,
  disk_free_gb: 100,
  os: 'darwin',
}

function model(): OllamaModel {
  return {
    name: 'qwen3:8b',
    family: 'qwen3',
    params_b: 8,
    quant: 'Q4_K_M',
    vram_required_gb: 5.2,
    ram_required_gb: 6.2,
    tags: ['general'],
    pulls: 100,
    updated_at: new Date().toISOString(),
    source: 'curated',
  }
}

describe('tpsFromEval', () => {
  it('converts eval_count/ns to t/s', () => {
    expect(tpsFromEval(64, 2_000_000_000)).toBe(32)
  })
  it('returns 0 on degenerate input', () => {
    expect(tpsFromEval(0, 1e9)).toBe(0)
    expect(tpsFromEval(64, 0)).toBe(0)
    expect(tpsFromEval(NaN, 1e9)).toBe(0)
  })
})

describe('calibrationRatio', () => {
  it('divides measured by estimated', () => {
    expect(calibrationRatio(40, 20)).toBe(2)
  })
  it('clamps to [0.25, 4]', () => {
    expect(calibrationRatio(1000, 10)).toBe(4)
    expect(calibrationRatio(1, 100)).toBe(0.25)
  })
  it('returns 1 on degenerate input', () => {
    expect(calibrationRatio(0, 20)).toBe(1)
    expect(calibrationRatio(20, 0)).toBe(1)
    expect(calibrationRatio(NaN, 20)).toBe(1)
  })
})

describe('calibration in scoring', () => {
  it('scoreModel scales speed by ratio', () => {
    const base = scoreModel(model(), null, hw)
    const fast = scoreModel(model(), null, hw, 2)
    expect(fast.speed_tps).toBe(base.speed_tps * 2)
  })
  it('scoreModels passes ratio through', () => {
    const [a] = scoreModels([model()], {}, hw, { topN: 1, showAll: true })
    const [b] = scoreModels([model()], {}, hw, { topN: 1, showAll: true, speedCalibrationRatio: 0.5 })
    expect(b.speed_tps).toBe(Math.round(a.speed_tps * 0.5))
  })
  it('invalid ratio falls back to 1', () => {
    const base = scoreModel(model(), null, hw)
    expect(scoreModel(model(), null, hw, NaN).speed_tps).toBe(base.speed_tps)
    expect(scoreModel(model(), null, hw, -2).speed_tps).toBe(base.speed_tps)
  })
})

describe('runBench (mocked daemon)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })
  it('parses eval counts and sanitizes malformed fields', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ eval_count: 64, eval_duration: 2_000_000_000 })),
      ),
    )
    const result = await runBench('qwen3:8b')
    expect(result.measured_tps).toBe(32)
    expect(result.eval_count).toBe(64)

    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ eval_count: 'bad', eval_duration: -1 })),
      ),
    )
    const bad = await runBench('qwen3:8b')
    expect(bad.measured_tps).toBe(0)
    expect(bad.eval_count).toBe(0)
  })
  it('surfaces ollama errors and rejects oversized or invalid responses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ error: 'model not found' }))),
    )
    await expect(runBench('m')).rejects.toThrow('ollama error: model not found')

    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response('', { headers: { 'content-length': String(2 * 1024 * 1024) } }),
      ),
    )
    await expect(runBench('m')).rejects.toThrow('bench response too large')

    vi.stubGlobal('fetch', vi.fn(async () => new Response('not json')))
    await expect(runBench('m')).rejects.toThrow('failed to parse bench result')
  })
  it('times out while the response body is still streaming', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            init?.signal?.addEventListener('abort', () => {
              controller.error(new DOMException('Aborted', 'AbortError'))
            })
          },
        })
        return new Response(stream, { status: 200 })
      }),
    )
    await expect(runBench('m', { timeoutMs: 20 })).rejects.toThrow(/timed out/)
  })
})

describe('listLocalModels (mocked daemon)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })
  function mockTags(body: unknown): void {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(body))),
    )
  }
  it('lists model names, skips nameless entries', async () => {
    mockTags({ models: [{ name: 'a:latest' }, {}, { name: '' }] })
    expect(await listLocalModels()).toEqual(['a:latest'])
  })
  it('returns [] when daemon unreachable, body invalid, or shape wrong', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => null));
    expect(await listLocalModels()).toEqual([])
    mockTags({ models: 'nope' })
    expect(await listLocalModels()).toEqual([])
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('invalid json')),
    )
    expect(await listLocalModels()).toEqual([])
  })
})

describe('calibration persistence (isolated tmp dir)', () => {
  const TMP = mkdtempSync(join(tmpdir(), 'whollama-bench-test-'))
  beforeAll(() => {
    process.env.WHOLLAMA_DIR = TMP
  })
  afterAll(() => {
    rmSync(TMP, { recursive: true, force: true })
  })
  it('roundtrips write → read, null when absent', async () => {
    expect(await readCalibration()).toBeNull()
    const cal = {
      vendor: 'apple',
      ratio: 0.49,
      measured_tps: 21,
      estimated_tps: 43,
      model: 'llama3.1:latest',
      at: new Date().toISOString(),
    }
    await writeCalibration(cal)
    expect(await readCalibration()).toEqual(cal)
  })
})
