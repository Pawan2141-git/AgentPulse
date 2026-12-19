import { CheckCircle2, XCircle, Clock, Loader2 } from 'lucide-react'

export const StatusPill = ({ status }: { status?: string }) => {
  const s = (status || 'unknown').toLowerCase()

  if (s === 'completed' || s === 'success') {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium border capitalize"
        style={{
          background: 'rgba(16, 185, 129, 0.12)',
          borderColor: 'rgba(16, 185, 129, 0.28)',
          color: 'var(--success)',
        }}
      >
        <CheckCircle2 className="w-3 h-3" />
        {s}
      </span>
    )
  }

  if (s === 'failed' || s === 'error' || s === 'timeout') {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium border capitalize"
        style={{
          background: 'rgba(244, 63, 94, 0.12)',
          borderColor: 'rgba(244, 63, 94, 0.28)',
          color: 'var(--danger)',
        }}
      >
        <XCircle className="w-3 h-3" />
        {s}
      </span>
    )
  }

  if (s === 'running') {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium border capitalize"
        style={{
          background: 'rgba(34, 211, 238, 0.12)',
          borderColor: 'rgba(34, 211, 238, 0.28)',
          color: 'var(--accent)',
        }}
      >
        <Loader2 className="w-3 h-3 animate-spin" />
        {s}
      </span>
    )
  }

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium border capitalize"
      style={{
        background: 'rgba(245, 158, 11, 0.12)',
        borderColor: 'rgba(245, 158, 11, 0.28)',
        color: 'var(--warning)',
      }}
    >
      <Clock className="w-3 h-3" />
      {s}
    </span>
  )
}
