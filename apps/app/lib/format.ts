export function formatHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

export function padIndex(value: number): string {
  return String(value).padStart(2, '0')
}

export function shortId(value: string): string {
  return value.slice(0, 8)
}
