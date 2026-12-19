import { Link } from 'react-router-dom'
import { AlertTriangle, BarChart3, Clock, Layers, ShieldCheck, Wrench } from 'lucide-react'
import { useTraceStats, useTraces, useHealth, formatDuration, formatRelativeTime } from '../hooks/useApi'
import { BackendStatusBadge } from '../components/BackendStatusBadge'
import { StatusPill } from '../components/StatusPill'
import {
  VolumeBarChart,
  StatusDonutChart,
  LatencyAreaChart,
  AgentBarList,
} from '../components/Charts'

export const AnalyticsPage = () => {
  const { stats, isLoading, error, mutate } = useTraceStats()
  const { traces } = useTraces(1, 8)
  const { health, isConnected, isLoading: healthLoading } = useHealth()

  if (isLoading && !stats) {
    return (
      <div className="space-y-6 animate-fade-up">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-28 w-full" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="skeleton h-64 w-full" />
          <div className="skeleton h-64 w-full" />
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="ap-card p-10 text-center max-w-lg mx-auto my-12">
        <AlertTriangle className="w-10 h-10 mx-auto mb-3" style={{ color: 'var(--danger)' }} />
        <h2 className="text-lg font-semibold mb-1">Analytics Unavailable</h2>
        <p className="text-sm mb-5" style={{ color: 'var(--text-secondary)' }}>{error.message}</p>
        <button type="button" onClick={() => void mutate()} className="ap-btn-primary px-4 py-2 text-sm cursor-pointer">
          Retry
        </button>
      </div>
    )
  }

  const total = stats?.total_traces ?? 0

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header Banner */}
      <div className="ap-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'rgba(34,211,238,0.12)' }}>
            <BarChart3 className="w-5 h-5" style={{ color: 'var(--accent)' }} />
          </div>
          <div>
            <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
              Global Telemetry & Performance
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Aggregated server-side across all {total} stored execution traces
            </p>
          </div>
        </div>
        <BackendStatusBadge isConnected={isConnected} isLoading={healthLoading} database={health?.database} />
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {[
          { label: 'Reliability', value: `${stats?.success_rate ?? 0}%`, icon: ShieldCheck, color: 'var(--success)' },
          { label: 'Average Latency', value: formatDuration(stats?.avg_duration_ms), icon: Clock, color: 'var(--accent)' },
          { label: 'P95 Latency', value: formatDuration(stats?.p95_duration_ms), icon: Clock, color: 'var(--accent-secondary)' },
          {
            label: 'Steps / Tools',
            value: `${stats?.total_steps ?? 0} / ${stats?.total_tool_calls ?? 0}`,
            icon: Layers,
            color: 'var(--warning)',
          },
        ].map((card) => {
          const Icon = card.icon
          return (
            <div key={card.label} className="ap-card ap-card-interactive p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs uppercase tracking-wider font-medium" style={{ color: 'var(--text-muted)' }}>
                  {card.label}
                </span>
                <Icon className="w-4 h-4" style={{ color: card.color }} />
              </div>
              <div className="text-2xl font-bold font-mono" style={{ color: 'var(--text-primary)' }}>
                {card.value}
              </div>
            </div>
          )
        })}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="ap-card p-6">
          <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--text-primary)' }}>
            Execution Volume Over Time
          </h3>
          <VolumeBarChart data={stats?.timeline ?? []} />
        </div>

        <div className="ap-card p-6">
          <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--text-primary)' }}>
            Latency Trend
          </h3>
          <LatencyAreaChart data={stats?.timeline ?? []} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="ap-card p-6">
          <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>
            Agent Distribution
          </h3>
          <AgentBarList agents={stats?.agents ?? []} />
        </div>

        <div className="ap-card p-6">
          <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--text-primary)' }}>
            Status Distribution
          </h3>
          <StatusDonutChart
            completed={stats?.completed_count ?? 0}
            failed={stats?.failed_count ?? 0}
            running={stats?.running_count ?? 0}
            pending={stats?.pending_count ?? 0}
          />
        </div>
      </div>

      {/* Recent Activity */}
      <div className="ap-card p-6">
        <div className="flex items-center gap-2 mb-4">
          <Wrench className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            Recent Execution Activity
          </h3>
        </div>
        {traces.length === 0 ? (
          <p className="text-sm text-center py-8" style={{ color: 'var(--text-muted)' }}>
            No recent activity yet.
          </p>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {traces.map((trace) => (
              <Link
                key={trace.trace_id}
                to={`/traces/${encodeURIComponent(trace.trace_id)}`}
                className="flex flex-wrap items-center justify-between gap-3 py-3 px-2 rounded-lg hover:bg-slate-500/5 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <StatusPill status={trace.status} />
                  <span className="font-medium text-sm truncate" style={{ color: 'var(--text-primary)' }}>
                    {trace.agent_name}
                  </span>
                  <span className="font-mono text-xs truncate" style={{ color: 'var(--accent)' }}>
                    {trace.trace_id}
                  </span>
                </div>
                <div className="flex items-center gap-4 text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                  <span>{formatDuration(trace.duration_ms)}</span>
                  <span>{formatRelativeTime(trace.started_at)}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
