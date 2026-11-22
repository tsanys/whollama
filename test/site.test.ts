import { describe, expect, it } from 'vitest'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SITE = path.join(ROOT, 'website')

describe('project site', () => {
  it('provides crawlable canonical pages and descriptions', async () => {
    const pages = [
      ['index.html', 'https://whollama.tsany.dev/'],
      ['getting-started/index.html', 'https://whollama.tsany.dev/getting-started/'],
      ['benchmarks/index.html', 'https://whollama.tsany.dev/benchmarks/'],
    ] as const

    for (const [file, canonical] of pages) {
      const html = await readFile(path.join(SITE, file), 'utf8')
      expect(html).toMatch(/<title>[^<]+<\/title>/)
      expect(html).toMatch(/<meta name="description" content="[^"]+"/)
      expect(html).toContain(`<link rel="canonical" href="${canonical}">`)
      expect(html).toContain('<meta name="viewport"')
      expect(html).toContain('<a class="skip-link" href="#main">')
    }
  })

  it('lists only published pages in a sitemap and permits crawling', async () => {
    const sitemap = await readFile(path.join(SITE, 'sitemap.xml'), 'utf8')
    const robots = await readFile(path.join(SITE, 'robots.txt'), 'utf8')

    expect(sitemap.match(/<loc>/g)).toHaveLength(3)
    expect(sitemap).toContain('https://whollama.tsany.dev/')
    expect(sitemap).toContain('https://whollama.tsany.dev/getting-started/')
    expect(sitemap).toContain('https://whollama.tsany.dev/benchmarks/')
    expect(robots).toContain('Allow: /')
    expect(robots).toContain('Sitemap: https://whollama.tsany.dev/sitemap.xml')
  })

  it('links the guides to real routes and external project destinations', async () => {
    const pages = await Promise.all([
      readFile(path.join(SITE, 'index.html'), 'utf8'),
      readFile(path.join(SITE, 'getting-started/index.html'), 'utf8'),
      readFile(path.join(SITE, 'benchmarks/index.html'), 'utf8'),
    ])

    for (const html of pages) {
      expect(html).toContain('https://github.com/tsanys/whollama')
      expect(html).toContain('https://www.npmjs.com/package/@tsany/whollama')
      expect(html).toContain('href="/getting-started/"')
      expect(html).toContain('href="/benchmarks/"')
    }
  })
})
