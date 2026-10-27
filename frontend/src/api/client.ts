import axios, { AxiosError } from 'axios'

export const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL ?? 'http://localhost:8000'}/api/v1`,
  withCredentials: true, // the refresh cookie lives on /api/v1/auth
  headers: { 'X-Requested-With': 'SlotEase' },
  timeout: 15000,
})

/** Every backend error has this shape (backend/app/errors.py). */
export interface ApiErrorBody {
  error: string
  message: string
  fields?: { field: string; message: string }[]
}

export class ApiError extends Error {
  status: number
  code: string
  fields: Record<string, string>

  constructor(status: number, code: string, message: string, fields: Record<string, string> = {}) {
    super(message)
    this.status = status
    this.code = code
    this.fields = fields
  }
}

export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err
  if (err instanceof AxiosError) {
    const body = err.response?.data as ApiErrorBody | undefined
    if (body?.error) {
      const fields = Object.fromEntries((body.fields ?? []).map((f) => [f.field, f.message]))
      return new ApiError(err.response!.status, body.error, body.message, fields)
    }
    if (!err.response) return new ApiError(0, 'NETWORK', "We couldn't reach SlotEase. Check your connection.")
  }
  return new ApiError(500, 'UNKNOWN', 'Something went wrong. Please try again.')
}

/** Wrap a request so React Query always sees an ApiError. */
export async function call<T>(request: Promise<{ data: T }>): Promise<T> {
  try {
    return (await request).data
  } catch (err) {
    throw toApiError(err)
  }
}
