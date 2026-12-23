const ART = [
  ' █   █',
  '▄█▄▄▄█▄▄',
  '████▀████▄',
  '█████████▀',
  '█████',
  '█████',
]

export interface RenderBannerOptions {
  version?: string
  color?: boolean
}

export function renderBanner({
  version = '',
  color = false,
}: RenderBannerOptions = {}): string {
  const green = (text: string): string =>
    color ? `\x1b[32m${text}\x1b[39m` : text
  const bold = (text: string): string =>
    color ? `\x1b[1m${text}\x1b[22m` : text
  const title = bold('whollama') + green('.') + (version ? ` v${version}` : '')
  const side = new Map<number, string>([
    [2, title],
    [3, 'the right Ollama model for your machine'],
  ])
  return ART.map(
    (line, i) => `  ${green(line.padEnd(12))}${side.get(i) ?? ''}`,
  ).join('\n')
}

export interface BannerVisibilityOptions {
  stream?: { isTTY?: boolean }
  json?: boolean
}

export function shouldShowBanner({
  stream = process.stdout,
  json = false,
}: BannerVisibilityOptions = {}): boolean {
  return Boolean(stream.isTTY) && !json
}

export function shouldUseBannerColor(
  stream: { isTTY?: boolean } = process.stdout,
  noColor = false,
): boolean {
  return (
    Boolean(stream.isTTY) &&
    !noColor &&
    !('NO_COLOR' in process.env) &&
    process.env.TERM !== 'dumb'
  )
}
