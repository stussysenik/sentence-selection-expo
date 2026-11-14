import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { detectUrls, isBlockedAddress, resolveLinks } from './links'

const publicLookup = async (hostname: string): Promise<string> => {
  // Test backdoor: pretend loopback resolves publicly so the fixture server
  // is fetchable; guard logic still runs against whatever this returns.
  if (hostname === '127.0.0.1' || hostname === 'localhost') return '93.184.216.34'
  if (hostname === 'vm.internal') return '10.0.0.7'
  return '93.184.216.34'
}

let server: Server
let base = ''
let requests = 0
beforeAll(async () => {
  server = createServer((req, res) => {
    requests += 1
    if (req.url === '/ok') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      res.end(
        '<html><title>Macro Paper</title>Bear markets follow 20 percent drawdowns.</html>',
      )
      return
    }
    if (req.url === '/forbidden') {
      res.writeHead(403, { 'content-type': 'text/plain' })
      res.end('nope')
      return
    }
    if (req.url === '/binary') {
      res.writeHead(200, { 'content-type': 'application/octet-stream' })
      res.end(Buffer.from([1, 2, 3]))
      return
    }
    if (req.url === '/huge') {
      res.writeHead(200, { 'content-type': 'text/plain' })
      res.end('x'.repeat(10_000))
      return
    }
    if (req.url === '/redirect') {
      res.writeHead(302, { location: '/ok' })
      res.end()
      return
    }
    if (req.url === '/redirect-private') {
      res.writeHead(302, { location: 'http://vm.internal/ok' })
      res.end()
      return
    }
    res.writeHead(404, { 'content-type': 'text/plain' })
    res.end('not found')
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  base = `http://127.0.0.1:${port}`
})
afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

describe('link detection', () => {
  test('detects unique urls in order and caps at 3', () => {
    const query = `a https://one.example/x b https://two.example/y c https://one.example/x d https://three.example/z e https://four.example/w`
    expect(detectUrls(query)).toEqual([
      'https://one.example/x',
      'https://two.example/y',
      'https://three.example/z',
      'https://four.example/w',
    ])
  })

  test('trailing punctuation is stripped', () => {
    expect(detectUrls('see https://one.example/x.')).toEqual([
      'https://one.example/x',
    ])
  })

  test('overlong urls are kept so each detected url resolves to an outcome', () => {
    const long = `https://one.example/${'a'.repeat(3_000)}`
    expect(detectUrls(`see ${long}`)).toEqual([long])
  })

  test('blocked ranges are private ipv4, ipv6, and v4-mapped', () => {
    expect(isBlockedAddress('127.0.0.1')).toBe(true)
    expect(isBlockedAddress('10.1.2.3')).toBe(true)
    expect(isBlockedAddress('172.16.9.9')).toBe(true)
    expect(isBlockedAddress('192.168.1.1')).toBe(true)
    expect(isBlockedAddress('169.254.1.1')).toBe(true)
    expect(isBlockedAddress('100.64.0.1')).toBe(true)
    expect(isBlockedAddress('::1')).toBe(true)
    expect(isBlockedAddress('fd00::1')).toBe(true)
    expect(isBlockedAddress('::ffff:127.0.0.1')).toBe(true)
    expect(isBlockedAddress('93.184.216.34')).toBe(false)
    expect(isBlockedAddress('8.8.8.8')).toBe(false)
  })
})

describe('link resolution', () => {
  test('overlong urls resolve to skipped/too_long without egress', async () => {
    let fetchCalled = 0
    const long = `https://one.example/${'a'.repeat(3_000)}`
    const result = await resolveLinks(`see ${long}`, {
      enabled: true,
      fetchImpl: async () => {
        fetchCalled += 1
        throw new Error('must not be called')
      },
    })
    expect(fetchCalled).toBe(0)
    expect(result.outcomes).toEqual([
      { url: long, status: 'skipped', reason: 'too_long' },
    ])
  })

  test('urls with embedded credentials are refused without egress', async () => {
    let fetchCalled = 0
    const result = await resolveLinks('see https://user:pass@one.example/x', {
      enabled: true,
      lookupImpl: publicLookup,
      fetchImpl: async () => {
        fetchCalled += 1
        throw new Error('must not be called')
      },
    })
    expect(fetchCalled).toBe(0)
    expect(result.outcomes[0]?.reason).toBe('credentials')
    expect(result.sources).toEqual([])
  })

  test('feature disabled by default: every link unreadable-as-disabled, zero egress', async () => {
    let fetchCalled = 0
    const result = await resolveLinks(`see ${base}/ok`, {
      enabled: false,
      fetchImpl: async () => {
        fetchCalled += 1
        throw new Error('must not be called')
      },
    })
    expect(fetchCalled).toBe(0)
    expect(result.outcomes).toEqual([{ url: `${base}/ok`, status: 'disabled' }])
    expect(result.sources).toEqual([])
  })

  test('loopback is blocked before any connection', async () => {
    const before = requests
    const result = await resolveLinks('see http://127.0.0.1:1/never', {
      enabled: true,
      lookupImpl: async () => '127.0.0.1',
    })
    expect(requests).toBe(before)
    expect(result.outcomes[0]?.status).toBe('unreadable')
    expect(result.outcomes[0]?.reason).toBe('blocked_address')
  })

  test('fetch ok yields a link source with stable id and title', async () => {
    const result = await resolveLinks(`what does ${base}/ok mean?`, {
      enabled: true,
      lookupImpl: publicLookup,
    })
    expect(result.outcomes).toEqual([{ url: `${base}/ok`, status: 'ok' }])
    expect(result.sources).toHaveLength(1)
    const source = result.sources[0]!
    expect(source.provider).toBe('link')
    expect(source.id).toMatch(/^link-[a-z0-9]+$/)
    expect(source.title).toBe('Macro Paper')
    expect(source.text).toContain('drawdowns')
  })

  test('403 yields unreadable with the status code in the reason', async () => {
    const result = await resolveLinks(`${base}/forbidden`, {
      enabled: true,
      lookupImpl: publicLookup,
    })
    expect(result.outcomes).toEqual([
      { url: `${base}/forbidden`, status: 'unreadable', reason: 'http_403' },
    ])
    expect(result.sources).toEqual([])
  })

  test('non-text body yields bad_content_type', async () => {
    const result = await resolveLinks(`${base}/binary`, {
      enabled: true,
      lookupImpl: publicLookup,
    })
    expect(result.outcomes[0]?.status).toBe('bad_content_type')
  })

  test('oversized body yields too_large', async () => {
    const result = await resolveLinks(`${base}/huge`, {
      enabled: true,
      lookupImpl: publicLookup,
      maxBytes: 1_024,
    })
    expect(result.outcomes[0]?.status).toBe('too_large')
  })

  test('redirects are followed within the limit; outcome reports the original url, source reports the final one', async () => {
    const result = await resolveLinks(`${base}/redirect`, {
      enabled: true,
      lookupImpl: publicLookup,
    })
    expect(result.outcomes).toEqual([{ url: `${base}/redirect`, status: 'ok' }])
    expect(result.sources[0]?.url).toBe(`${base}/ok`)
  })

  test('redirect to a private range is refused at the next hop', async () => {
    const before = requests
    const result = await resolveLinks(`${base}/redirect-private`, {
      enabled: true,
      lookupImpl: publicLookup,
    })
    expect(result.outcomes[0]?.status).toBe('unreadable')
    expect(result.outcomes[0]?.reason).toBe('blocked_address')
    expect(requests).toBe(before + 1) // exactly the redirect request, never the target
  })

  test('links past the cap are reported skipped without being fetched', async () => {
    const before = requests
    const query = [1, 2, 3, 4, 5].map((n) => `${base}/missing-${n}`).join(' ')
    const result = await resolveLinks(query, {
      enabled: true,
      lookupImpl: publicLookup,
    })
    expect(result.outcomes.map((o) => o.status)).toEqual([
      'unreadable',
      'unreadable',
      'unreadable',
      'skipped',
      'skipped',
    ])
    expect(result.outcomes[3]?.reason).toBe('cap')
    expect(requests).toBe(before + 3) // only the first three were fetched
    expect(result.sources).toEqual([])
  })

  test('timeout yields timeout status', async () => {
    const silent = createServer(() => {
      // never responds
    })
    await new Promise<void>((resolve) => silent.listen(0, '127.0.0.1', resolve))
    const { port } = silent.address() as AddressInfo
    try {
      const result = await resolveLinks(`http://127.0.0.1:${port}/hang`, {
        enabled: true,
        lookupImpl: publicLookup,
        timeoutMs: 100,
      })
      expect(result.outcomes[0]?.status).toBe('timeout')
    } finally {
      await new Promise<void>((resolve) => silent.close(() => resolve()))
    }
  })
})
