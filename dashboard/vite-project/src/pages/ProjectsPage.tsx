import { Link } from 'react-router-dom'
import { Bot, ArrowRight, CheckCircle2, XCircle, Clock, AlertTriangle } from 'lucide-react'
import { useTraceStats, formatDuration, formatRelativeTime } from '../hooks/useApi'

export const ProjectsPage = () => {
  const { stats, isLoading, error, mutate } = useTraceStats()

  if (isLoading && !stats) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 animate-fade-up">
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton h-48 w-full" />
        ))}
      </div>
    )
  }

  if (error) {
    return (
      <div className="ap-card p-10 text-center max-w-lg mx-auto my-12">
        <AlertTriangle className="w-10 h-10 mx-auto mb-3" style={{ color: 'var(--danger)' }} />
        <p className="text-sm mb-4" style={{ color: 'var(--text-secondary)' }}>{error.message}</p>
        <button type="button" onClick={() => void mutate()} className="ap-btn-primary px-4 py-2 text-sm cursor-pointer">
          Retry
        </button>
      </div>
    )
  }

  const agents = stats?.agents ?? []

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="ap-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
            Active Agents & Projects ({agents.length})
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Live agent registry derived automatically from incoming observability traces
          </p>
        </div>
        <Link to="/traces" className="ap-btn-ghost px-3.5 py-2 text-xs font-medium inline-flex items-center gap-1.5">
          Explore All Traces <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {agents.length === 0 ? (
        <div className="ap-card p-12 text-center">
          <Bot className="w-12 h-12 mx-auto mb-3" style={{ color: 'var(--text-muted)' }} />
          <h3 className="text-base font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>
            No agents discovered yet
          </h3>
          <p className="text-sm max-w-md mx-auto" style={{ color: 'var(--text-secondary)' }}>
            Send your first trace using the <strong>New Trace</strong> button or the Python SDK to automatically populate agents here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {agents.map((ag, idx) => (
            <div
              key={ag.agent_name}
              className={`ap-card ap-card-interactive p-6 flex flex-col justify-between animate-fade-up animate-delay-${(idx % 4) + 1}`}
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{
                        background: 'linear-gradient(135deg, rgba(6,182,212,0.18), rgba(99,102,241,0.18))',
                        border: '1px solid var(--border-strong)',
                      }}
                    >
                      <Bot className="w-5 h-5" style={{ color: 'var(--accent)' }} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                        {ag.agent_name}
                      </h3>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        Last seen {formatRelativeTime(ag.last_seen)}
                      </p>
                    </div>
                  </div>

                  <span
                    className="text-xs font-mono font-semibold px-2.5 py-1 rounded-full"
                    style={{ background: 'rgba(16,185,129,0.12)', color: 'var(--success)' }}
                  >
                    {ag.success_rate}%
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="mb-4">
                  <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(148,163,184,0.14)' }}>
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(4, ag.success_rate)}%`,
                        background: ag.success_rate >= 80 ? '#10b981' : ag.success_rate >= 50 ? '#f59e0b' : '#f43f5e',
                      }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 text-center mb-5">
                  <div className="rounded-xl p-2.5 border" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
                    <CheckCircle2 className="w-3.5 h-3.5 mx-auto mb-1" style={{ color: 'var(--success)' }} />
                    <div className="text-sm font-bold font-mono">{ag.completed}</div>
                    <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Passed</div>
                  </div>
                  <div className="rounded-xl p-2.5 border" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
                    <XCircle className="w-3.5 h-3.5 mx-auto mb-1" style={{ color: 'var(--danger)' }} />
                    <div className="text-sm font-bold font-mono">{ag.failed}</div>
                    <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Failed</div>
                  </div>
                  <div className="rounded-xl p-2.5 border" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
                    <Clock className="w-3.5 h-3.5 mx-auto mb-1" style={{ color: 'var(--accent)' }} />
                    <div className="text-sm font-bold font-mono">{formatDuration(ag.avg_duration_ms)}</div>
                    <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Avg</div>
                  </div>
                </div>
              </div>

              <Link
                to={`/traces?agent=${encodeURIComponent(ag.agent_name)}`}
                className="ap-btn-ghost w-full py-2 text-xs font-medium inline-flex items-center justify-center gap-1.5"
              >
                View {ag.total_traces} Traces <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
