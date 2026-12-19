import React, { useState } from 'react'
import { mutate } from 'swr'
import { type AuthUser } from '../hooks/useApi'
import { Sidebar } from './Sidebar'
import { TopNavigation } from './TopNavigation'
import { CreateTraceModal } from './CreateTraceModal'
import { RunAgentModal } from './RunAgentModal'

interface DashboardLayoutProps {
  children: React.ReactNode
  user: AuthUser
  theme: 'dark' | 'light'
  onToggleTheme: () => void
  onLogout: () => void
}

export const DashboardLayout = ({
  children,
  user,
  theme,
  onToggleTheme,
  onLogout,
}: DashboardLayoutProps) => {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [runAgentOpen, setRunAgentOpen] = useState(false)

  return (
    <div className="min-h-screen flex">
      <Sidebar
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        user={user}
        onLogout={onLogout}
      />

      <div className="flex-1 flex flex-col min-w-0 lg:ml-64">
        <TopNavigation
          onOpenMobile={() => setMobileOpen(true)}
          onOpenCreateTrace={() => setCreateOpen(true)}
          onOpenRunAgent={() => setRunAgentOpen(true)}
          theme={theme}
          onToggleTheme={onToggleTheme}
          user={user}
          onLogout={onLogout}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        <footer
          className="border-t px-6 py-4 text-xs flex flex-wrap items-center justify-between gap-2"
          style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
        >
          <span>AgentPulse v0.1.0 · AI Agent Observability Console</span>
          <span className="font-mono">FastAPI + SQLite + React 19</span>
        </footer>
      </div>

      <CreateTraceModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => {
          void mutate(() => true)
        }}
      />

      <RunAgentModal
        isOpen={runAgentOpen}
        onClose={() => setRunAgentOpen(false)}
        onCompleted={() => {
          void mutate(() => true)
        }}
      />
    </div>
  )
}
