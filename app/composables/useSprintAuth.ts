export function useSprintAuth() {
  const { getToken, isSignedIn } = useAuth()
  const { user } = useUser()
  const clerk = useClerk()

  async function getAccessToken(): Promise<string | null> {
    if (import.meta.server) return null
    try {
      return (await getToken.value()) ?? null
    } catch {
      return null
    }
  }

  async function authHeaders(): Promise<Record<string, string>> {
    const token = await getAccessToken()
    return token ? { Authorization: `Bearer ${token}` } : {}
  }

  async function signInWithGoogle(next = '/makewithmakey/register') {
    if (import.meta.server) return
    const c = clerk.value
    if (!c) {
      throw new Error('Clerk is not initialized yet.')
    }
    if (c.client?.signIn) {
      await c.client.signIn.authenticateWithRedirect({
        strategy: 'oauth_google',
        redirectUrl: `/makewithmakey/auth/callback?next=${encodeURIComponent(next)}`,
        redirectUrlComplete: next,
      })
      return
    }
    c.openSignIn({ fallbackRedirectUrl: next })
  }

  async function signOut() {
    if (import.meta.server) return
    try {
      await clerk.value?.signOut()
    } catch {
      // ignore
    }
  }

  return {
    isSignedIn,
    user,
    getAccessToken,
    authHeaders,
    signInWithGoogle,
    signOut,
  }
}
