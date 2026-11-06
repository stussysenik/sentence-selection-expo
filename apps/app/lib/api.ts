import Constants from 'expo-constants'
import { Platform } from 'react-native'
import { SelectResponseSchema, type SelectResponse } from '@repo/core/contracts'
import type { StrategyName } from '@repo/core/types'

function defaultBaseUrl(): string {
  if (Platform.OS === 'web') return 'http://localhost:8787'
  const host = Constants.expoConfig?.hostUri?.split(':')[0]
  return `http://${host ?? 'localhost'}:8787`
}

const configured = process.env.EXPO_PUBLIC_API_URL?.trim()

export const API_URL = (
  configured && configured.length > 0 ? configured : defaultBaseUrl()
).replace(/\/+$/, '')

export type SelectOptions = {
  readonly query: string
  readonly strategy: StrategyName
  readonly topK: number
  readonly signal: AbortSignal
}

async function errorMessage(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => null)
  if (body && typeof body === 'object') {
    const error = (body as { error?: unknown }).error
    if (typeof error === 'string') return error
  }
  return `Request failed (${response.status}).`
}

export async function select(options: SelectOptions): Promise<SelectResponse> {
  let response: Response
  try {
    response = await fetch(`${API_URL}/api/select`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        query: options.query,
        strategy: options.strategy,
        topK: options.topK,
      }),
      signal: options.signal,
    })
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error
    throw new Error('API unavailable.')
  }

  if (!response.ok) throw new Error(await errorMessage(response))

  const body: unknown = await response.json()
  const parsed = SelectResponseSchema.safeParse(body)
  if (!parsed.success) throw new Error('Response shape is invalid.')
  return parsed.data
}
