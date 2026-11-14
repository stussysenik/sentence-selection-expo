export const RETRY_POLICY = {
  maxAttempts: 3,
  budgetMs: 120_000,
} as const

export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE'

export type RetryInfo = {
  readonly attempt: number
  readonly maxAttempts: number
  readonly delayMs: number
  readonly status?: number
  readonly error?: unknown
}

export type HttpOptions = {
  readonly method?: HttpMethod
  readonly body?: unknown
  readonly signal?: AbortSignal
  readonly timeoutMs?: number
  readonly retries?: number
  readonly budgetMs?: number
  readonly onAttempt?: (attempt: number, maxAttempts: number) => void
  readonly onRetry?: (info: RetryInfo) => void
  readonly random?: () => number
  readonly sleep?: (ms: number, signal?: AbortSignal) => Promise<void>
  /** extra request headers (e.g. if-none-match for ETag revalidation) */
  readonly headers?: Record<string, string>
  /** response headers (lower-cased keys) — fires for 2xx and 304 alike */
  readonly onResponseHeaders?: (headers: Record<string, string>) => void
  /** called when the server answers 304; its value becomes the return */
  readonly onNotModified?: () => unknown | Promise<unknown>
}

export class HttpError extends Error {
  readonly status: number
  readonly code: string
  readonly retryable: boolean
  readonly retryAfterMs?: number

  constructor(
    message: string,
    options: {
      status?: number
      code?: string
      retryable?: boolean
      retryAfterMs?: number
    } = {},
  ) {
    super(message)
    this.name = 'HttpError'
    this.status = options.status ?? 0
    this.code = options.code ?? 'request_failed'
    this.retryable = options.retryable ?? false
    this.retryAfterMs = options.retryAfterMs
  }
}

export function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: unknown }).name === 'AbortError'
  )
}

export function newRequestId(): string {
  const cryptoObject = globalThis.crypto as
    | { randomUUID?: () => string }
    | undefined
  if (typeof cryptoObject?.randomUUID === 'function') {
    return cryptoObject.randomUUID()
  }
  return `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
}

const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504])

export function isRetryableStatus(status: number): boolean {
  return RETRYABLE_STATUS.has(status)
}

export function retryDelay(
  attempt: number,
  random: () => number = Math.random,
): number {
  const base = Math.min(30_000, 750 * 2 ** Math.max(0, attempt - 1))
  const jitter = 0.5 + random() * 0.5
  return Math.round(base * jitter)
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(abortError())
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      reject(abortError())
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

function abortError(): Error {
  const error = new Error('The request was cancelled.')
  error.name = 'AbortError'
  return error
}

function deadline(signal: AbortSignal | undefined, timeoutMs: number) {
  const controller = new AbortController()
  let timedOut = false
  const onAbort = () => controller.abort()
  if (signal) {
    if (signal.aborted) controller.abort()
    else signal.addEventListener('abort', onAbort, { once: true })
  }
  const timer =
    timeoutMs > 0
      ? setTimeout(() => {
          timedOut = true
          controller.abort()
        }, timeoutMs)
      : undefined

  return {
    signal: controller.signal,
    timedOut: () => timedOut,
    cleanup: () => {
      if (timer !== undefined) clearTimeout(timer)
      signal?.removeEventListener('abort', onAbort)
    },
  }
}

function retryAfterMs(response: Response): number | undefined {
  const value = response.headers.get('retry-after')
  if (!value) return undefined
  const seconds = Number(value)
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000)
  const date = Date.parse(value)
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now())
}

async function errorFromResponse(response: Response): Promise<HttpError> {
  const body: unknown = await response.json().catch(() => null)
  if (body && typeof body === 'object') {
    const record = body as { error?: unknown; message?: unknown }
    const code = typeof record.error === 'string' ? record.error : 'request_failed'
    const message =
      typeof record.message === 'string'
        ? record.message
        : typeof record.error === 'string'
          ? record.error
          : `Request failed (${response.status}).`
    return new HttpError(message, {
      status: response.status,
      code,
      retryable: isRetryableStatus(response.status),
      retryAfterMs: retryAfterMs(response),
    })
  }
  return new HttpError(`Request failed (${response.status}).`, {
    status: response.status,
    code: 'request_failed',
    retryable: isRetryableStatus(response.status),
    retryAfterMs: retryAfterMs(response),
  })
}

export async function requestJson<T>(
  baseUrl: string,
  path: string,
  options: HttpOptions = {},
): Promise<T> {
  const url = `${baseUrl}${path}`
  const maxAttempts = Math.max(
    1,
    (options.retries ?? RETRY_POLICY.maxAttempts - 1) + 1,
  )
  const random = options.random ?? Math.random
  const wait = options.sleep ?? sleep
  const budgetStarted = Date.now()
  const remainingMs = () =>
    options.budgetMs === undefined
      ? Number.POSITIVE_INFINITY
      : Math.max(0, options.budgetMs - (Date.now() - budgetStarted))
  const budgetExhausted = () =>
    new HttpError('The request took too long. Try again.', {
      code: 'timeout',
      retryable: true,
    })

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    if (remainingMs() <= 0) throw budgetExhausted()
    options.onAttempt?.(attempt, maxAttempts)
    const limit = deadline(
      options.signal,
      Math.min(options.timeoutMs ?? 20_000, remainingMs()),
    )

    try {
      const response = await fetch(url, {
        method: options.method ?? 'GET',
        headers: {
          ...(options.body ? { 'content-type': 'application/json' } : {}),
          ...options.headers,
        },
        body: options.body ? JSON.stringify(options.body) : undefined,
        signal: limit.signal,
      })

      if (options.onResponseHeaders) {
        const flat: Record<string, string> = {}
        response.headers.forEach((value, key) => {
          flat[key.toLowerCase()] = value
        })
        options.onResponseHeaders(flat)
      }

      if (response.status === 304 && options.onNotModified !== undefined) {
        return (await options.onNotModified()) as T
      }

      if (!response.ok) {
        const failure = await errorFromResponse(response)
        if (!failure.retryable) throw failure
        if (attempt >= maxAttempts) throw failure
        const waitLeft = remainingMs()
        if (waitLeft <= 0) throw budgetExhausted()
        const delayMs = failure.retryAfterMs ?? retryDelay(attempt, random)
        options.onRetry?.({
          attempt,
          maxAttempts,
          delayMs,
          status: response.status,
          error: failure,
        })
        await wait(Math.min(delayMs, waitLeft), options.signal)
        continue
      }

      if (response.status === 204) return undefined as T
      const text = await response.text()
      if (text.length === 0) return undefined as T
      try {
        return JSON.parse(text) as T
      } catch {
        throw new HttpError(`API returned invalid JSON from ${path}.`, {
          status: response.status,
          code: 'invalid_json',
        })
      }
    } catch (error) {
      if (options.signal?.aborted) throw abortError()
      if (error instanceof HttpError) throw error

      const timedOut = isAbortError(error) || limit.timedOut()
      const failure = timedOut
        ? new HttpError('The request timed out. Try again.', {
            code: 'timeout',
            retryable: true,
          })
        : new HttpError(
            'The request could not reach the service. Check your connection and try again.',
            { code: 'network', retryable: true },
          )
      if (attempt >= maxAttempts) throw failure
      const waitLeft = remainingMs()
      if (waitLeft <= 0) throw budgetExhausted()
      const delayMs = retryDelay(attempt, random)
      options.onRetry?.({
        attempt,
        maxAttempts,
        delayMs,
        error,
      })
      await wait(Math.min(delayMs, waitLeft), options.signal)
    } finally {
      limit.cleanup()
    }
  }

  throw new HttpError('Request failed.', { code: 'request_failed' })
}
