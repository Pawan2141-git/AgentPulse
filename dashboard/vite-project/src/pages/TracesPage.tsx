import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Search, Trash2, ChevronLeft, ChevronRight, AlertTriangle, ExternalLink } from 'lucide-react'
import { mutate as globalMutate } from 'swr'
import {
  useTraces,
  deleteTraceRequest,
  formatDuration,
  formatRelativeTime,
} from '../hooks/useApi'
import { StatusPill } from '../components/StatusPill'

const STATUS_OPTIONS = ['', 'completed', 'running', 'pending', 'failed']

export const TracesPage = () => {
  const [searchParams] = useSearchParams()
  const [page, setPage] = useState(1)
  const [agentInput, setAgentInput] = useState(searchParams.get('agent') || '')
  const [agentFilter, setAgentFilter] = useState(searchParams.get('agent') || '')
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '')
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  // Debounce agent search input
  useEffect(() => {
    const t = setTimeout(() => {
      setAgentFilter(agentInput)
      setPage(1)
    }, 260)
    return () => clearTimeout(t)
  }, [agentInput])

  const { traces, total, page: currentPage, totalPages, isLoading, error, mutate } = useTraces(
    page,
    20,
    agentFilter || undefined,
    statusFilter || undefined
  )

  const handleDelete = async (traceId: string) => {
    setActionError(null)
    setDeletingId(traceId)
    try {
      await deleteTraceRequest(traceId)
      await mutate()
      await globalMutate('/api/v1/traces/stats')
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete trace')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Filters Bar */}
      <div className="ap-card p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-4 md:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
            <input
              type="text"
              placeholder="Search by agent name (e.g. Research)…"
              value={agentInput}
              onChange={(e) => setAgentInput(e.target.value)}
              className="ap-input w-full pl-9 pr-3 py-2 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {STATUS_OPTIONS.map((st) => {
              const active = statusFilter === st
              return (
                <button
                  key={st || 'all'}
                  type="button"
                  onClick={() => {
                    setStatusFilter(st)
                    setPage(1)
                  }}
                  className="px-3 py-1.5 rounded-full text-xs font-medium capitalize transition-all cursor-pointer border"
                  style={{
                    background: active ? 'var(--bg-hover)' : 'var(--bg-elevated)',
                    borderColor: active ? 'var(--border-strong)' : 'var(--border-subtle)',
                    color: active ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  {st || 'All'}
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
          <span>
            Showing <strong style={{ color: 'var(--text-primary)' }}>{traces.length}</strong> of{' '}
            <strong style={{ color: 'var(--text-primary)' }}>{total}</strong> traces
          </span>
          {(agentInput || statusFilter) && (
            <button
              type="button"
              onClick={() => {
                setAgentInput('')
                setAgentFilter('')
                setStatusFilter('')
                setPage(1)
              }}
              className="hover:underline cursor-pointer"
              style={{ color: 'var(--accent)' }}
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {actionError && (
        <div
          className="rounded-xl px-4 py-3 text-xs border flex items-center gap-2"
          style={{ background: 'rgba(244,63,94,0.12)', borderColor: 'rgba(244,63,94,0.3)', color: 'var(--danger)' }}
        >
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          {actionError}
        </div>
      )}

      {/* Error State */}
      {error ? (
        <div className="ap-card p-8 text-center">
          <AlertTriangle className="w-9 h-9 mx-auto mb-3" style={{ color: 'var(--danger)' }} />
          <p className="text-sm mb-4" style={{ color: 'var(--text-secondary)' }}>{error.message}</p>
          <button type="button" onClick={() => void mutate()} className="ap-btn-primary px-4 py-2 text-sm cursor-pointer">
            Retry
          </button>
        </div>
      ) : (
        /* Table */
        <div className="ap-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wider" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                  <th className="py-3.5 px-6 font-medium">Trace ID</th>
                  <th className="py-3.5 px-4 font-medium">Agent</th>
                  <th className="py-3.5 px-4 font-medium">Status</th>
                  <th className="py-3.5 px-4 font-medium">Duration</th>
                  <th className="py-3.5 px-4 font-medium">Started</th>
                  <th className="py-3.5 px-6 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {isLoading && traces.length === 0 ? (
                  [0, 1, 2, 3].map((i) => (
                    <tr key={i} className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                      <td colSpan={6} className="py-4 px-6">
                        <div className="skeleton h-5 w-full" />
                      </td>
                    </tr>
                  ))
                ) : traces.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-14 text-sm" style={{ color: 'var(--text-muted)' }}>
                      No matching traces found. Try clearing your filters or creating a new trace.
                    </td>
                  </tr>
                ) : (
                  traces.map((trace) => (
                    <tr
                      key={trace.trace_id}
                      className="border-b last:border-b-0 transition-colors hover:bg-slate-500/5"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <td className="py-3.5 px-6">
                        <Link
                          to={`/traces/${encodeURIComponent(trace.trace_id)}`}
                          className="font-mono text-xs hover:underline"
                          style={{ color: 'var(--accent)' }}
                        >
                          {trace.trace_id}
                        </Link>
                      </td>
                      <td className="py-3.5 px-4 font-medium" style={{ color: 'var(--text-primary)' }}>
                        {trace.agent_name}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusPill status={trace.status} />
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {formatDuration(trace.duration_ms)}
                      </td>
                      <td className="py-3.5 px-4 text-xs" style={{ color: 'var(--text-muted)' }} title={new Date(trace.started_at).toLocaleString()}>
                        {formatRelativeTime(trace.started_at)}
                      </td>
                      <td className="py-3.5 px-6">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            to={`/traces/${encodeURIComponent(trace.trace_id)}`}
                            className="ap-btn-ghost px-2.5 py-1.5 text-xs inline-flex items-center gap-1"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Inspect
                          </Link>
                          <button
                            type="button"
                            onClick={() => void handleDelete(trace.trace_id)}
                            disabled={deletingId === trace.trace_id}
                            className="p-1.5 rounded-lg border transition-colors hover:bg-rose-500/15 cursor-pointer disabled:opacity-50"
                            style={{ borderColor: 'var(--border-subtle)', color: 'var(--danger)' }}
                            title="Delete trace"
                            aria-label={`Delete trace ${trace.trace_id}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div
            className="px-6 py-3.5 border-t flex items-center justify-between text-xs"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            <span>
              Page <strong style={{ color: 'var(--text-primary)' }}>{currentPage}</strong> of{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{totalPages}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={currentPage <= 1}
                className="ap-btn-ghost px-3 py-1.5 inline-flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Prev
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages}
                className="ap-btn-ghost px-3 py-1.5 inline-flex items-center gap-1 cursor-pointer"
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
