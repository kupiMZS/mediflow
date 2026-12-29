import { createContext, useCallback, useContext, useState } from 'react'
import api from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(null)

  async function login(email, password) {
    const { data } = await api.post('/auth/login', {
      email,
      password,
    })

    api.defaults.headers.common.Authorization =
      `Bearer ${data.token}`

    setToken(data.token)
    setUser(data.user)

    return data.user
  }

  const logout = useCallback(() => {
    delete api.defaults.headers.common.Authorization
    setToken(null)
    setUser(null)
  }, [])

  return (
    <AuthContext.Provider
      value={{ user, token, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext)
}
