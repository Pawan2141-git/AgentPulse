import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { mutate } from 'swr'
import './index.css'

import {
  type AuthUser,
  clearAuthSession,
  fetchMeRequest,
  getStoredToken,
  getStoredUser,
  setAuthSession,
  setStoredUser,
} from './hooks/useApi'
import { DashboardLayout } from './components/DashboardLayout'
import { AuthPage } from './pages/AuthPage'
import { OverviewPage } from './pages/OverviewPage'
import { TracesPage } from './pages/TracesPage'
import { TraceDetailsPage } from './pages/TraceDetailsPage'
import { AnalyticsPage } from './pages/AnalyticsPage'
import { ProjectsPage } from './pages/ProjectsPage'
import { SettingsPage } from './pages/SettingsPage'

export const App = () => {
  const [user, setUser] = useState<AuthUser | null>(() =>
    getStoredToken() ? getStoredUser() : null
  )
  const [authReady, setAuthReady] = useState<boolean>(() => !getStoredToken())
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('agentpulse_theme') === 'light' ? 'light' : 'dark'
    } catch {
      return 'dark'
    }
  })

  useEffect(() => {
    const root = document.documentElement
    root.classList.remove('dark', 'light')
    root.classList.add(theme)
    try {
      localStorage.setItem('agentpulse_theme', theme)
    } catch {
      // ignore
    }
  }, [theme])

  useEffect(() => {
    const token = getStoredToken()
    if (!token) {
      setAuthReady(true)
      return
    }
    let cancelled = false
    fetchMeRequest()
      .then((me) => {
        if (cancelled) return
        setStoredUser(me)
        setUser(me)
      })
      .catch(() => {
        if (cancelled) return
        clearAuthSession()
        setUser(null)
      })
      .finally(() => {
        if (!cancelled) setAuthReady(true)
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const handleUnauthorized = () => {
      clearAuthSession()
      setUser(null)
    }
    window.addEventListener('agentpulse:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('agentpulse:unauthorized', handleUnauthorized)
  }, [])

  const handleAuthSuccess = (token: string, loggedInUser: AuthUser) => {
    setAuthSession(token, loggedInUser)
    setUser(loggedInUser)
    setAuthReady(true)
    void mutate(() => true, undefined, { revalidate: true })
  }

  const handleLogout = () => {
    clearAuthSession()
    setUser(null)
    void mutate(() => true, undefined, { revalidate: false })
  }

  const handleUserUpdated = (updated: AuthUser) => {
    setStoredUser(updated)
    setUser(updated)
  }

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))

  if (!authReady) {
    return (
      <div
        className="min-h-screen flex items-center justify-center text-sm"
        style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-muted)' }}
      >
        Verifying session…
      </div>
    )
  }

  if (!user) {
    return <AuthPage theme={theme} onToggleTheme={toggleTheme} onAuthSuccess={handleAuthSuccess} />
  }

  return (
    <BrowserRouter>
      <DashboardLayout
        user={user}
        theme={theme}
        onToggleTheme={toggleTheme}
        onLogout={handleLogout}
      >
        <Routes>
          <Route path="/" element={<OverviewPage />} />
          <Route path="/traces" element={<TracesPage />} />
          <Route path="/traces/:traceId" element={<TraceDetailsPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route
            path="/settings"
            element={<SettingsPage user={user} onUserUpdated={handleUserUpdated} />}
          />
          <Route path="*" element={<OverviewPage />} />
        </Routes>
      </DashboardLayout>
    </BrowserRouter>
  )
}

const rootElement = document.getElementById('root')
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <App />
    </StrictMode>
  )
}
