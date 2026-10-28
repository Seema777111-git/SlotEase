import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Theme } from '../lib/brand'
import { api, call } from './client'

/**
 * Session handling.
 * - The access token (15 min) lives only in memory, never in localStorage, so a script
 *   injected into the page can't read a long-lived credential.
 * - The refresh token is an httpOnly cookie on /api/v1/auth set by the backend.
 * - On a 401 the client refreshes once and retries the request.
 */

export interface SessionUser {
  id: number
  email: string
  role: 'owner' | 'staff'
}

export interface SessionBusiness {
  id: number
  name: string
  slug: string
  phone: string
  plan: string
  timezone: string
  theme?: Theme
}

interface TokenResponse {
  access_token: string
  expires_in: number
  user: SessionUser
  business: SessionBusiness
}

export interface RegisterInput {
  business_name: string
  phone: string
  email: string
  password: string
  slug?: string
  timezone?: string
}

let accessToken: string | null = null

// Not a credential: just remembers that this browser has an owner session worth restoring,
// so customers on public pages never trigger a refresh call (and a 401) on every visit.
const SESSION_HINT = 'slotease_has_session'
const hint = {
  get: () => { try { return localStorage.getItem(SESSION_HINT) === '1' } catch { return false } },
  set: (on: boolean) => { try { if (on) localStorage.setItem(SESSION_HINT, '1'); else localStorage.removeItem(SESSION_HINT) } catch { /* private mode */ } },
}
let refreshing: Promise<string | null> | null = null

async function refreshAccess(): Promise<TokenResponse | null> {
  try {
    const data = await call<TokenResponse>(api.post('/auth/refresh'))
    accessToken = data.access_token
    return data
  } catch {
    accessToken = null
    return null
  }
}

api.interceptors.request.use((config) => {
  if (accessToken && !config.url?.startsWith('/auth/')) config.headers.Authorization = `Bearer ${accessToken}`
  return config
})

api.interceptors.response.use(undefined, async (error) => {
  const original = error.config
  const code = error.response?.data?.error
  const retryable = error.response?.status === 401 && ['TOKEN_EXPIRED', 'INVALID_TOKEN', 'NOT_AUTHENTICATED'].includes(code)
  if (!retryable || original._retried || original.url?.startsWith('/auth/')) throw error
  original._retried = true
  refreshing ??= refreshAccess().then((r) => r?.access_token ?? null).finally(() => (refreshing = null))
  const token = await refreshing
  if (!token) {
    window.dispatchEvent(new Event('slotease:signed-out'))
    throw error
  }
  original.headers.Authorization = `Bearer ${token}`
  return api(original)
})

interface AuthState {
  status: 'loading' | 'signed-in' | 'signed-out'
  user: SessionUser | null
  business: SessionBusiness | null
  login: (email: string, password: string) => Promise<void>
  register: (input: RegisterInput) => Promise<void>
  logout: () => Promise<void>
  setBusiness: (b: SessionBusiness) => void
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<AuthState['status']>('loading')
  const [user, setUser] = useState<SessionUser | null>(null)
  const [business, setBusiness] = useState<SessionBusiness | null>(null)

  const accept = useCallback((data: TokenResponse) => {
    accessToken = data.access_token
    hint.set(true)
    setUser(data.user)
    setBusiness(data.business)
    setStatus('signed-in')
  }, [])

  const signedOut = useCallback(() => {
    accessToken = null
    hint.set(false)
    setUser(null)
    setBusiness(null)
    setStatus('signed-out')
    queryClient.removeQueries({ queryKey: ['owner'] })
  }, [queryClient])

  useEffect(() => {
    let cancelled = false
    const restore = hint.get() ? refreshAccess() : Promise.resolve(null)
    void restore.then((data) => {
      if (cancelled) return
      if (data) accept(data)
      else signedOut()
    })
    window.addEventListener('slotease:signed-out', signedOut)
    return () => {
      cancelled = true
      window.removeEventListener('slotease:signed-out', signedOut)
    }
  }, [accept, signedOut])

  const value = useMemo<AuthState>(
    () => ({
      status,
      user,
      business,
      setBusiness,
      login: async (email, password) => accept(await call<TokenResponse>(api.post('/auth/login', { email, password }))),
      register: async (input) => accept(await call<TokenResponse>(api.post('/auth/register', input))),
      logout: async () => {
        try {
          await api.post('/auth/logout')
        } finally {
          signedOut()
        }
      },
    }),
    [status, user, business, accept, signedOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
