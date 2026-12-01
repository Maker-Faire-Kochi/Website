import { createClient, type SupabaseClient } from '@supabase/supabase-js'

let sprintClient: SupabaseClient | null = null

export function useSprintSupabase(): SupabaseClient {
  if (import.meta.server) {
    throw new Error('useSprintSupabase is browser-only')
  }
  if (sprintClient) return sprintClient
  const config = useRuntimeConfig()
  const url = config.public.supabaseUrl as string
  const key = config.public.supabaseAnonKey as string
  if (!url || !key) {
    throw new Error('Supabase public config missing')
  }
  sprintClient = createClient(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
      storageKey: 'mwm-supabase-auth',
    },
  })
  return sprintClient
}

export function useSprintAuth() {
  async function getAccessToken(): Promise<string | null> {
    if (import.meta.server) return null
    try {
      const sb = useSprintSupabase()
      const { data } = await sb.auth.getSession()
      return data.session?.access_token ?? null
    } catch {
      return null
    }
  }

  async function authHeaders(): Promise<Record<string, string>> {
    const token = await getAccessToken()
    return token ? { Authorization: `Bearer ${token}` } : {}
  }

  async function signInWithGoogle(next = '/makewithmakey/register') {
    const sb = useSprintSupabase()
    const redirectTo = `${window.location.origin}/makewithmakey/auth/callback?next=${encodeURIComponent(next)}`
    const { error } = await sb.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo },
    })
    if (error) throw error
  }

  async function signOut() {
    if (import.meta.server) return
    try {
      const sb = useSprintSupabase()
      await sb.auth.signOut()
    } catch {
      // ignore
    }
  }

  return {
    getAccessToken,
    authHeaders,
    signInWithGoogle,
    signOut,
  }
}
