import React, { createContext, useContext, useEffect, useState } from 'react'
import * as SecureStore from 'expo-secure-store'
import { login as apiLogin, type LoginResult } from '../api/auth'

type AuthState = {
  isLoading: boolean
  isLoggedIn: boolean
  role: string | null
  fullName: string | null
  orgName: string | null
  phone: string | null
  userId: number | null
  login: (credential: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthState>({} as AuthState)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isLoading, setIsLoading] = useState(true)
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [role, setRole] = useState<string | null>(null)
  const [fullName, setFullName] = useState<string | null>(null)
  const [orgName, setOrgName] = useState<string | null>(null)
  const [phone, setPhone] = useState<string | null>(null)
  const [userId, setUserId] = useState<number | null>(null)

  // Check for saved tokens on app start
  useEffect(() => {
    ;(async () => {
      try {
        const access = await SecureStore.getItemAsync('access_token')
        const savedRole = await SecureStore.getItemAsync('user_role')
        const savedName = await SecureStore.getItemAsync('user_name')
        const savedOrg = await SecureStore.getItemAsync('org_name')
        const savedPhone = await SecureStore.getItemAsync('user_phone')
        const savedUserId = await SecureStore.getItemAsync('user_id')
        if (access && savedRole) {
          setIsLoggedIn(true)
          setRole(savedRole)
          setFullName(savedName)
          setOrgName(savedOrg)
          setPhone(savedPhone)
          setUserId(savedUserId ? parseInt(savedUserId) : null)
        }
      } finally {
        setIsLoading(false)
      }
    })()
  }, [])

  async function login(credential: string, password: string) {
    const result: LoginResult = await apiLogin(credential, password)

    // Only delivery and org_user roles are allowed on mobile
    if (!['delivery', 'org_user'].includes(result.role)) {
      throw new Error('Access denied. This app is for delivery and organization users only.')
    }

    await SecureStore.setItemAsync('access_token', result.access)
    await SecureStore.setItemAsync('refresh_token', result.refresh)
    await SecureStore.setItemAsync('user_role', result.role)
    await SecureStore.setItemAsync('user_name', result.full_name)
    if (result.org_name) await SecureStore.setItemAsync('org_name', result.org_name)
    if (result.phone) await SecureStore.setItemAsync('user_phone', result.phone)
    await SecureStore.setItemAsync('user_id', String(result.userId))

    setIsLoggedIn(true)
    setRole(result.role)
    setFullName(result.full_name)
    setOrgName(result.org_name ?? null)
    setPhone(result.phone ?? null)
    setUserId(result.userId)
  }

  async function logout() {
    await SecureStore.deleteItemAsync('access_token')
    await SecureStore.deleteItemAsync('refresh_token')
    await SecureStore.deleteItemAsync('user_role')
    await SecureStore.deleteItemAsync('user_name')
    await SecureStore.deleteItemAsync('org_name')
    await SecureStore.deleteItemAsync('user_phone')
    await SecureStore.deleteItemAsync('user_id')
    setIsLoggedIn(false)
    setRole(null)
    setFullName(null)
    setOrgName(null)
    setPhone(null)
    setUserId(null)
  }

  return (
    <AuthContext.Provider value={{ isLoading, isLoggedIn, role, fullName, orgName, phone, userId, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
