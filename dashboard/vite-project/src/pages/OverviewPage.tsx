import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  CheckCircle2,
  XCircle,
  Gauge,
  Layers,
  Wrench,
  ArrowRight,
  AlertTriangle,
  Sparkles,
} from 'lucide-react'
import {
  useTraces,
  useTraceStats,
  useSuggestions,
  fetchWorkspaceAiSuggestions,
  type TraceSuggestions,
  formatDuration,
  formatRelativeTime,
} from '../hooks/useApi'
import { StatusPill } from '../components/StatusPill'
import { VolumeBarChart, StatusDonutChart, LatencyAreaChart } from '../components/Charts'
import { ClientSuggestionsCard } from '../components/ClientSuggestionsCard'

export const OverviewPage = () => {
  const { stats, isLoading: statsLoading, error: statsError, mutate: mutateStats } = useTraceStats()
  const { traces, isLoading: tracesLoading, error: tracesError, mutate: mutateTraces } = useTraces(1, 8)
  const { suggestionsData } = useSuggestions()
  const [aiReview, setAiReview] = useState<TraceSuggestions | null>(null)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState<string | null>(null)

  const handleRunAiReview = async () => {
    setAiLoading(true)
    setAiError(null)
    try {
      const res = await fetchWorkspaceAiSuggestions()
      setAiReview(res)
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach local AI gateway')
    } finally {
      setAiLoading(false)
    }
  }

  const isLoading = (statsLoading && !stats) || (tracesLoading && traces.length === 0)
  const error = statsError || tracesError

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-up">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="ap-card p-5 space-y-3">
              <div className="skeleton h-4 w-24" />
              <div className="skeleton h-8 w-20" />
              <div className="skeleton h-3 w-32" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {[0, 1, 2].map((i) => (
            <div key={i} className="ap-card p-6">
              <div className="skeleton h-5 w-40 mb-4" />
              <div className="skeleton h-48 w-full" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="ap-card p-8 text-center max-w-xl mx-auto my-12 animate-fade-up">
        <AlertTriangle className="w-10 h-10 mx-auto mb-3" style={{ color: 'var(--danger)' }} />
        <h2 className="text-lg font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>
          Could not reach AgentPulse API
        </h2>
        <p className="text-sm mb-5" style={{ color: 'var(--text-secondary)' }}>
          {error.message}. Make sure the FastAPI server is running on port 8000.
        </p>
        <button
          type="button"
          onClick={() => {
            void mutateStats()
            void mutateTraces()
          }}
          className="ap-btn-primary px-5 py-2.5 text-sm cursor-pointer"
        >
          Retry Connection
        </button>
      </div>
    )
  }

  const totalTraces = stats?.total_traces ?? 0
  const completedCount = stats?.completed_count ?? 0
  const failedCount = stats?.failed_count ?? 0
  const runningCount = stats?.running_count ?? 0
  const pendingCount = stats?.pending_count ?? 0
  const successRate = stats?.success_rate ?? 0

  const kpis = [
    {
      label: 'Total Executions',
      value: totalTraces.toLocaleString(),
      sub: `${stats?.unique_agents ?? 0} active agent${(stats?.unique_agents ?? 0) === 1 ? '' : 's'}`,
      icon: Activity,
      color: '#22c55e',
      tint: 'rgba(34, 197, 94, 0.14)',
      accentBar: 'linear-gradient(90deg, #22c55e, #16a34a)',
    },
    {
      label: 'Success Rate',
      value: `${successRate}%`,
      sub: `${completedCount} completed runs`,
      icon: CheckCircle2,
      color: '#22c55e',
      tint: 'rgba(34, 197, 94, 0.14)',
      accentBar: 'linear-gradient(90deg, #22c55e, #15803d)',
    },
    {
      label: 'Failed Runs',
      value: failedCount.toLocaleString(),
      sub: `${runningCount} running · ${pendingCount} pending`,
      icon: XCircle,
      color: failedCount > 0 ? '#fb7185' : '#94a3b8',
      tint: failedCount > 0 ? 'rgba(244, 63, 94, 0.14)' : 'rgba(148, 163, 184, 0.12)',
      accentBar: failedCount > 0 ? 'linear-gradient(90deg, #fb7185, #e11d48)' : 'linear-gradient(90deg, #64748b, #94a3b8)',
    },
    {
      label: 'Avg / P95 Latency',
      value: formatDuration(stats?.avg_duration_ms),
      sub: `P95: ${formatDuration(stats?.p95_duration_ms)}`,
      icon: Gauge,
      color: '#a78bfa',
      tint: 'rgba(139, 92, 246, 0.14)',
      accentBar: 'linear-gradient(90deg, #8b5cf6, #ec4899)',
    },
  ]

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon
          return (
            <div
              key={kpi.label}
              className={`ap-card ap-card-interactive p-5 relative overflow-hidden animate-fade-up animate-delay-${idx + 1}`}
            >
              <div className="absolute top-0 left-0 right-0 h-1" style={{ background: kpi.accentBar }} />
              <div className="flex items-start justify-between mb-3 pt-1">
                <span className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  {kpi.label}
                </span>
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center"
                  style={{ background: kpi.tint }}
                >
                  <Icon className="w-4 h-4" style={{ color: kpi.color }} />
                </div>
              </div>
              <div className="text-3xl font-bold font-mono tracking-tight mb-1" style={{ color: 'var(--text-primary)' }}>
                {kpi.value}
              </div>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {kpi.sub}
              </div>
            </div>
          )
        })}
      </div>

      {/* Telemetry Highlights Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 animate-fade-up animate-delay-2">
        <div className="ap-card px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'rgba(34,211,238,0.12)' }}>
              <Layers className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            </div>
            <div>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Total Execution Steps</div>
              <div className="text-xl font-bold font-mono" style={{ color: 'var(--text-primary)' }}>
                {(stats?.total_steps ?? 0).toLocaleString()}
              </div>
            </div>
          </div>
          <Link to="/analytics" className="text-xs font-medium inline-flex items-center gap-1" style={{ color: 'var(--accent)' }}>
            Analytics <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="ap-card px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'rgba(129,140,248,0.14)' }}>
              <Wrench className="w-5 h-5" style={{ color: 'var(--accent-secondary)' }} />
            </div>
            <div>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Total Tool Invocations</div>
              <div className="text-xl font-bold font-mono" style={{ color: 'var(--text-primary)' }}>
                {(stats?.total_tool_calls ?? 0).toLocaleString()}
              </div>
            </div>
          </div>
          <Link to="/projects" className="text-xs font-medium inline-flex items-center gap-1" style={{ color: 'var(--accent)' }}>
            Agents <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Live Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-up animate-delay-3">
        <div className="ap-card p-6">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Execution Volume
            </h2>
            <span className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
              by hour
            </span>
          </div>
          <VolumeBarChart data={stats?.timeline ?? []} />
        </div>

        <div className="ap-card p-6">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Status Breakdown
            </h2>
            <span className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
              {totalTraces} total
            </span>
          </div>
          <StatusDonutChart
            completed={completedCount}
            failed={failedCount}
            running={runningCount}
            pending={pendingCount}
          />
        </div>

        <div className="ap-card p-6">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Latency Trend
            </h2>
            <span className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
              avg ms
            </span>
          </div>
          <LatencyAreaChart data={stats?.timeline ?? []} />
        </div>
      </div>

      {/* Recent Executions Table */}
      <div className="ap-card overflow-hidden animate-fade-up animate-delay-4">
        <div
          className="px-6 py-4 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Recent Executions
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Latest agent runs streamed from SQLite
            </p>
          </div>
          <Link
            to="/traces"
            className="text-xs font-medium inline-flex items-center gap-1 hover:underline"
            style={{ color: 'var(--accent)' }}
          >
            View all traces <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs uppercase tracking-wider" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                <th className="py-3 px-6 font-medium">Agent</th>
                <th className="py-3 px-4 font-medium">Trace ID</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Duration</th>
                <th className="py-3 px-6 font-medium text-right">Started</th>
              </tr>
            </thead>
            <tbody>
              {traces.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-sm" style={{ color: 'var(--text-muted)' }}>
                    No traces recorded yet. Click <strong>New Trace</strong> above to send your first execution.
                  </td>
                </tr>
              ) : (
                traces.map((trace) => (
                  <tr
                    key={trace.trace_id}
                    className="border-b last:border-b-0 transition-colors hover:bg-slate-500/5"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <td className="py-3.5 px-6 font-medium" style={{ color: 'var(--text-primary)' }}>
                      {trace.agent_name}
                    </td>
                    <td className="py-3.5 px-4">
                      <Link
                        to={`/traces/${encodeURIComponent(trace.trace_id)}`}
                        className="font-mono text-xs hover:underline"
                        style={{ color: 'var(--accent)' }}
                      >
                        {trace.trace_id}
                      </Link>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusPill status={trace.status} />
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {formatDuration(trace.duration_ms)}
                    </td>
                    <td className="py-3.5 px-6 text-right text-xs" style={{ color: 'var(--text-muted)' }} title={new Date(trace.started_at).toLocaleString()}>
                      {formatRelativeTime(trace.started_at)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Client Suggestions & Health Insights */}
      {suggestionsData && (
        <div className="space-y-3">
          {aiError && (
            <div
              className="rounded-xl p-3 text-xs border"
              style={{
                background: 'rgba(239,68,68,0.1)',
                borderColor: 'rgba(239,68,68,0.3)',
                color: 'var(--danger)',
              }}
            >
              {aiError}
            </div>
          )}
          <ClientSuggestionsCard
            healthScore={aiReview?.health_score ?? suggestionsData.health_score}
            totalAnalyzed={suggestionsData.total_analyzed}
            suggestions={aiReview?.suggestions ?? suggestionsData.suggestions}
            aiSummary={aiReview?.ai_summary}
            aiSource={aiReview?.source}
            headerAction={
              <button
                type="button"
                onClick={() => void handleRunAiReview()}
                disabled={aiLoading}
                className="ap-btn-primary px-3 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className={`w-3.5 h-3.5 ${aiLoading ? 'animate-spin' : ''}`} />
                {aiLoading ? 'Analyzing…' : aiReview?.ai_summary ? 'Refresh AI Review' : 'Run AI Review'}
              </button>
            }
          />
        </div>
      )}
    </div>
  )
}
