import { Menu, RefreshCw, Sun, Moon, Plus, Play, LogOut } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { mutate } from 'swr'
import { useState } from 'react'
import { type AuthUser, useHealth } from '../hooks/useApi'
import { BackendStatusBadge } from './BackendStatusBadge'

interface TopNavigationProps {
  onOpenMobile: () => void
  onOpenCreateTrace: () => void
  onOpenRunAgent: () => void
  theme: 'dark' | 'light'
  onToggleTheme: () => void
  user: AuthUser
  onLogout: () => void
}

const routeTitle = (pathname: string): { title: string; subtitle: string } => {
  if (pathname === '/') return { title: 'Overview', subtitle: 'Live telemetry across your AI agents' }
  if (pathname === '/traces') return { title: 'Traces Explorer', subtitle: 'Search, filter, and inspect every execution' }
  if (pathname.startsWith('/traces/')) return { title: 'Trace Inspector', subtitle: 'Waterfall steps, payloads, and tool calls' }
  if (pathname === '/analytics') return { title: 'Analytics', subtitle: 'Performance trends, latency, and reliability' }
  if (pathname === '/projects') return { title: 'Agents & Projects', subtitle: 'Per-agent health, volume, and run history' }
  if (pathname === '/settings') return { title: 'Settings', subtitle: 'Backend connection, refresh cadence, and SDK' }
  return { title: 'AgentPulse', subtitle: 'AI Agent Observability' }
}

export const TopNavigation = ({
  onOpenMobile,
  onOpenCreateTrace,
  onOpenRunAgent,
  theme,
  onToggleTheme,
  user,
  onLogout,
}: TopNavigationProps) => {
  const location = useLocation()
  const { health, isConnected, isLoading } = useHealth()
  const [refreshing, setRefreshing] = useState(false)
  const meta = routeTitle(location.pathname)

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      await mutate(() => true)
    } finally {
      setTimeout(() => setRefreshing(false), 400)
    }
  }

  return (
    <header
      className="sticky top-0 z-30 h-16 border-b px-4 sm:px-6 flex items-center justify-between gap-4"
      style={{
        background: 'var(--bg-surface)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobile}
          className="lg:hidden p-2 rounded-lg border cursor-pointer"
          style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          aria-label="Open menu"
        >
          <Menu className="w-4 h-4" />
        </button>
        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
            {meta.title}
          </h1>
          <p className="hidden sm:block text-xs truncate" style={{ color: 'var(--text-muted)' }}>
            {meta.subtitle}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
        <div className="hidden md:block">
          <BackendStatusBadge
            isConnected={isConnected}
            isLoading={isLoading}
            database={health?.database}
          />
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          className="ap-btn-ghost p-2 cursor-pointer"
          title="Refresh all data"
          aria-label="Refresh data"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className="ap-btn-ghost p-2 cursor-pointer"
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          aria-label="Toggle color theme"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onOpenRunAgent}
          className="ap-btn-primary px-3 py-2 text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Play className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Run Agent</span>
        </button>

        <button
          type="button"
          onClick={onOpenCreateTrace}
          className="ap-btn-ghost px-3 py-2 text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">New Trace</span>
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="ap-btn-ghost px-2.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer text-rose-400"
          title={`Signed in as ${user.email} — Sign Out`}
          aria-label="Sign Out"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">Sign Out</span>
        </button>
      </div>
    </header>
  )
}
