import { Wifi, WifiOff, Loader2 } from 'lucide-react'

interface BackendStatusBadgeProps {
  isConnected: boolean
  isLoading?: boolean
  database?: string
}

export const BackendStatusBadge = ({ isConnected, isLoading = false, database }: BackendStatusBadgeProps) => {
  if (isLoading) {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border"
        style={{
          background: 'rgba(148, 163, 184, 0.12)',
          borderColor: 'rgba(148, 163, 184, 0.25)',
          color: 'var(--text-secondary)',
        }}
      >
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
        Checking…
      </span>
    )
  }

  if (isConnected) {
    return (
      <span
        className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium border"
        style={{
          background: 'rgba(16, 185, 129, 0.12)',
          borderColor: 'rgba(16, 185, 129, 0.30)',
          color: 'var(--success)',
        }}
      >
        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse-ring" />
        <Wifi className="w-3 h-3" />
        <span>API Online{database ? ` · DB ${database}` : ''}</span>
      </span>
    )
  }

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border"
      style={{
        background: 'rgba(244, 63, 94, 0.12)',
        borderColor: 'rgba(244, 63, 94, 0.30)',
        color: 'var(--danger)',
      }}
    >
      <WifiOff className="w-3 h-3" />
      <span>API Offline</span>
    </span>
  )
}
