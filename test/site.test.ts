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

  it('wires brand icons, manifest, social image, and logo lockups into every page', async () => {
    const pages = [
      'index.html',
      'getting-started/index.html',
      'benchmarks/index.html',
    ]
    const headTags = [
      '<link rel="icon" href="/favicon.ico" sizes="32x32">',
      '<link rel="icon" href="/favicon.svg" type="image/svg+xml">',
      '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
      '<link rel="manifest" href="/site.webmanifest">',
      '<meta property="og:image" content="https://whollama.tsany.dev/og-image.png">',
    ]

    for (const file of pages) {
      const html = await readFile(path.join(SITE, file), 'utf8')
      for (const tag of headTags) expect(html).toContain(tag)
      expect(html).not.toContain('data:image/svg+xml')
      expect(html.match(/src="\/lockup-light\.svg"/g)).toHaveLength(2)
      expect(html).toContain('class="brand-logo"')
      expect(html).toContain('aria-label="Whollama home"')
      expect(html).toMatch(/<a class="nav-source"[\s\S]*?<svg[\s\S]*?<\/svg>[\s\S]*?<span>GitHub<\/span>[\s\S]*?<\/a>/)
      expect(html).toContain('<script src="/site.js" defer></script>')
    }
  })

  it('ships every referenced brand asset with a valid manifest', async () => {
    const requiredAssets = [
      'favicon.ico',
      'favicon.svg',
      'apple-touch-icon.png',
      'icon-192.png',
      'icon-512.png',
      'icon-maskable-512.png',
      'og-image.png',
      'site.webmanifest',
      'lockup-light.svg',
      'fonts/JetBrainsMono-Regular.woff2',
      'fonts/JetBrainsMono-Medium.woff2',
      'fonts/JetBrainsMono-SemiBold.woff2',
      'fonts/JetBrainsMono-Bold.woff2',
      'fonts/OFL.txt',
      'site.js',
    ]
    for (const asset of requiredAssets) {
      const content = await readFile(path.join(SITE, asset))
      expect(content.byteLength).toBeGreaterThan(0)
    }

    const manifest = JSON.parse(
      await readFile(path.join(SITE, 'site.webmanifest'), 'utf8'),
    ) as {
      name: string
      short_name: string
      theme_color: string
      background_color: string
      icons: Array<{ src: string }>
    }
    expect(manifest).toMatchObject({
      name: 'Whollama',
      short_name: 'Whollama',
      theme_color: '#f1efe7',
      background_color: '#f1efe7',
    })
    expect(manifest.icons.map((icon) => icon.src)).toEqual([
      '/icon-192.png',
      '/icon-512.png',
      '/icon-maskable-512.png',
    ])

    const lockup = await readFile(path.join(SITE, 'lockup-light.svg'), 'utf8')
    expect(lockup).toContain('<svg')
    expect(lockup).toContain('aria-label="Whollama"')
    const styles = await readFile(path.join(SITE, 'styles.css'), 'utf8')
    expect(styles).toContain('.brand-logo')
    expect(styles).toContain('font-family: "JetBrains Mono"')
    expect(styles).toContain('/fonts/JetBrainsMono-Regular.woff2')
    expect(styles).toContain('.code-block')
    expect(styles).toContain('.copy-button')
    expect(styles).toMatch(/\.article\s*\{[^}]*width:\s*min\(100% - 3rem, 76rem\)/)
    expect(styles).not.toContain('Georgia')

    const script = await readFile(path.join(SITE, 'site.js'), 'utf8')
    expect(script).toContain('copy-button')
    expect(script).toContain('navigator.clipboard.writeText')
  })
})
