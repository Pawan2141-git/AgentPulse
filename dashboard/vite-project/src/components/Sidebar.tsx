import { NavLink } from 'react-router-dom'
import {
  Activity,
  LayoutDashboard,
  ListTree,
  BarChart3,
  Bot,
  Settings,
  X,
  LogOut,
} from 'lucide-react'
import { type AuthUser, useHealth } from '../hooks/useApi'

interface SidebarProps {
  mobileOpen: boolean
  onClose: () => void
  user: AuthUser
  onLogout: () => void
}

const navItems = [
  { label: 'Overview', href: '/', icon: LayoutDashboard, end: true },
  { label: 'Traces', href: '/traces', icon: ListTree, end: false },
  { label: 'Analytics', href: '/analytics', icon: BarChart3, end: false },
  { label: 'Agents & Projects', href: '/projects', icon: Bot, end: false },
  { label: 'Settings', href: '/settings', icon: Settings, end: false },
]

export const Sidebar = ({ mobileOpen, onClose, user, onLogout }: SidebarProps) => {
  const { isConnected, isLoading } = useHealth()
  const initials = (user.full_name || user.email)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'AP'

  const content = (
    <div className="flex flex-col h-full">
      {/* Brand Header */}
      <div
        className="h-16 px-5 flex items-center justify-between border-b flex-shrink-0"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center relative"
            style={{
              background: 'linear-gradient(135deg, #06b6d4 0%, #6366f1 100%)',
              boxShadow: '0 6px 18px -6px rgba(34, 211, 238, 0.55)',
            }}
          >
            <Activity className="w-5 h-5 text-white" />
          </div>
          <div className="leading-tight">
            <div className="text-base font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
              AgentPulse
            </div>
            <div className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
              Observability Console
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="lg:hidden p-1.5 rounded-lg hover:bg-slate-500/15 cursor-pointer"
          style={{ color: 'var(--text-secondary)' }}
          aria-label="Close navigation menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Main navigation">
        <div className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>
          Workspace
        </div>
        {navItems.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.href}
              to={item.href}
              end={item.end}
              onClick={onClose}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150 ${
                  isActive ? 'shadow-sm' : ''
                }`
              }
              style={({ isActive }) => ({
                background: isActive ? 'var(--bg-hover)' : 'transparent',
                color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
                border: isActive ? '1px solid var(--border-strong)' : '1px solid transparent',
              })}
            >
              <Icon className="w-4 h-4 flex-shrink-0 transition-transform duration-150 group-hover:scale-110" />
              <span>{item.label}</span>
            </NavLink>
          )
        })}
      </nav>

      {/* Footer Status & User */}
      <div
        className="p-4 border-t flex-shrink-0 space-y-2.5"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div
          className="rounded-xl p-2.5 border flex items-center justify-between gap-2"
          style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-cyan-500 text-white text-xs font-bold flex items-center justify-center flex-shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <div
                className="text-xs font-semibold truncate"
                style={{ color: 'var(--text-primary)' }}
              >
                {user.full_name}
              </div>
              <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                {user.email}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-400 transition-colors cursor-pointer flex-shrink-0"
            title="Sign Out"
            aria-label="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        <div
          className="rounded-xl p-3 border"
          style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
              FastAPI Engine
            </span>
            <span
              className={`w-2 h-2 rounded-full ${
                isLoading ? 'bg-slate-400' : isConnected ? 'bg-emerald-400 animate-pulse-ring' : 'bg-rose-500'
              }`}
            />
          </div>
          <div className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
            {isLoading ? 'Checking…' : isConnected ? 'Connected · v0.1.0' : 'Disconnected'}
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className="hidden lg:block fixed left-0 top-0 bottom-0 w-64 z-40 border-r"
        style={{
          background: 'var(--bg-surface)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {content}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside
            className="relative w-72 max-w-[82vw] h-full border-r z-10 animate-fade-up"
            style={{
              background: 'var(--bg-surface-solid)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {content}
          </aside>
        </div>
      )}
    </>
  )
}
