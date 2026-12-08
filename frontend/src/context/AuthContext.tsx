import { createContext, useState, useEffect } from 'react'
import { ACCOUNT_BLOCKED_EVENT } from '../services/api/axios'
import { setAccessToken } from '../services/api/tokenHolder'
import { refreshAccessToken, logout as logoutRequest } from '../services/auth/authService'
import { getCurrentUser } from '../services/user/userService'

interface AuthUser {
  id: string
  name: string
  email: string
  role: string
  emailVerified: boolean
}

interface AuthContextValue {
  user: AuthUser | null
  accessToken: string | null
  isAuthenticated: boolean
  isLoading: boolean
  isAccountBlocked: boolean

  setCredentials: (
    user: AuthUser,
    accessToken: string,
  ) => void

  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

function AuthProvider({ children }: { children: React.ReactNode }) {

  const [user, setUser] = useState<AuthUser | null>(null)                                // Stores the currently authenticated user.

  const [accessToken, setAccessTokenState] = useState<string | null>(null)                    // Stores the current access token in memory.
  
  const [isLoading, setIsLoading] = useState(true)                                        // Tracks whether authentication initialization is still running.
  const [isAccountBlocked, setIsAccountBlocked] = useState(false)

  const isAuthenticated = user !== null

  
  const setCredentials = (                                                                 // Stores the user and access token after successful login.
    user: AuthUser,
    accessToken: string,
  ) => {
    setUser(user)
    setAccessTokenState(accessToken)
    setAccessToken(accessToken)                                      // Keep the access token available to Axios outside the React tree.
    setIsAccountBlocked(false)
    setIsLoading(false)
  }
  
  const logout = async () => {
    try {
      await logoutRequest()
    } finally {
      // Clear local authentication state even if the request fails.
      setUser(null)
      setAccessTokenState(null)
      setAccessToken(null)
    }
  }

  useEffect(() => {
    let cancelled = false
    let blocked = false

    function clearSession() {
      setUser(null)
      setAccessTokenState(null)
      setAccessToken(null)
    }

    function handleAccountBlocked() {
      blocked = true
      clearSession()
      setIsAccountBlocked(true)
      setIsLoading(false)
    }

    async function restoreSession() {
      try {
        const token = await refreshAccessToken()
        if (cancelled || blocked) return

        setAccessTokenState(token)
        setAccessToken(token)

        const currentUser = await getCurrentUser()
        if (!cancelled && !blocked) setUser(currentUser)
      } catch {
        if (!cancelled) clearSession()
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    window.addEventListener(ACCOUNT_BLOCKED_EVENT, handleAccountBlocked)
    void restoreSession()

    return () => {
      cancelled = true
      window.removeEventListener(ACCOUNT_BLOCKED_EVENT, handleAccountBlocked)
    }
  }, [])
  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        isAuthenticated,
        isLoading,
        isAccountBlocked,
        setCredentials,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export { AuthProvider }
export default AuthContext
