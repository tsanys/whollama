import { afterEach, describe, expect, it } from 'vitest'
import {
  renderBanner,
  shouldShowBanner,
  shouldUseBannerColor,
} from '../src/cli/banner.js'

const TRACKED_ENV = ['NO_COLOR', 'TERM'] as const
const originalEnv = Object.fromEntries(
  TRACKED_ENV.map((key) => [key, process.env[key]]),
)

afterEach(() => {
  for (const key of TRACKED_ENV) {
    const value = originalEnv[key]
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
})

describe('renderBanner', () => {
  it('renders the Whollama mark, version, and tagline', () => {
    const output = renderBanner({ version: '1.0.0' })
    expect(output).toContain('████▀████▄')
    expect(output).toContain('whollama.')
    expect(output).toContain(' v1.0.0')
    expect(output).toContain('the right Ollama model for your machine')
    expect(output).not.toContain('\x1b[')
  })

  it('adds ANSI colors only when requested', () => {
    const output = renderBanner({ version: '1.0.0', color: true })
    expect(output).toContain('\x1b[32m')
    expect(output).toContain('\x1b[1m')
    expect(output).toContain('\x1b[39m')
  })
})

describe('banner visibility', () => {
  it('shows only on a TTY and outside JSON mode', () => {
    expect(shouldShowBanner({ stream: { isTTY: true } })).toBe(true)
    expect(shouldShowBanner({ stream: { isTTY: false } })).toBe(false)
    expect(shouldShowBanner({ stream: { isTTY: true }, json: true })).toBe(false)
  })

  it('honors NO_COLOR, TERM=dumb, --no-color, and non-TTY streams', () => {
    delete process.env.NO_COLOR
    process.env.TERM = 'xterm-256color'
    expect(shouldUseBannerColor({ isTTY: true })).toBe(true)
    expect(shouldUseBannerColor({ isTTY: false })).toBe(false)
    expect(shouldUseBannerColor({ isTTY: true }, true)).toBe(false)

    process.env.NO_COLOR = '1'
    expect(shouldUseBannerColor({ isTTY: true })).toBe(false)

    delete process.env.NO_COLOR
    process.env.TERM = 'dumb'
    expect(shouldUseBannerColor({ isTTY: true })).toBe(false)
  })
})
