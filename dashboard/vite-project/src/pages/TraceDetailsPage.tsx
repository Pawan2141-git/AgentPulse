import { useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Copy, Check, Trash2, AlertTriangle, Layers, Wrench, Sparkles } from 'lucide-react'
import { mutate as globalMutate } from 'swr'
import { useTrace, useHealth, deleteTraceRequest, fetchTraceSuggestions, type TraceSuggestions, formatDuration } from '../hooks/useApi'
import { BackendStatusBadge } from '../components/BackendStatusBadge'
import { StatusPill } from '../components/StatusPill'
import { ClientSuggestionsCard } from '../components/ClientSuggestionsCard'

const JsonBlock = ({ label, data }: { label: string; data: unknown }) => {
  const [copied, setCopied] = useState(false)
  const formatted = JSON.stringify(data ?? null, null, 2)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatted)
      setCopied(true)
      setTimeout(() => setCopied(false), 1200)
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="ap-card p-5 flex flex-col">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
          {label}
        </h3>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="ap-btn-ghost px-2.5 py-1 text-xs inline-flex items-center gap-1 cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre
        className="text-xs font-mono rounded-xl p-4 overflow-auto max-h-64 border"
        style={{
          background: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-secondary)',
        }}
      >
        {formatted}
      </pre>
    </div>
  )
}

export const TraceDetailsPage = () => {
  const { traceId } = useParams<{ traceId: string }>()
  const navigate = useNavigate()
  // Always call hooks unconditionally (fixes Rules of Hooks violation)
  const { trace, isLoading, error, mutate } = useTrace(traceId)
  const { health, isConnected, isLoading: healthLoading } = useHealth()
  const [deleting, setDeleting] = useState(false)
  const [aiSuggestions, setAiSuggestions] = useState<TraceSuggestions | null>(null)
  const [loadingSuggestions, setLoadingSuggestions] = useState(false)
  const [suggestionsError, setSuggestionsError] = useState<string | null>(null)

  const handleGetSuggestions = async () => {
    if (!traceId) return
    setLoadingSuggestions(true)
    setSuggestionsError(null)
    try {
      const res = await fetchTraceSuggestions(traceId, true)
      setAiSuggestions(res)
    } catch (err) {
      setSuggestionsError(err instanceof Error ? err.message : 'Unable to generate suggestions')
    } finally {
      setLoadingSuggestions(false)
    }
  }

  const handleDelete = async () => {
    if (!traceId) return
    setDeleting(true)
    try {
      await deleteTraceRequest(traceId)
      await globalMutate('/api/v1/traces/stats')
      navigate('/traces')
    } catch {
      setDeleting(false)
    }
  }

  if (!traceId) {
    return (
      <div className="ap-card p-10 text-center max-w-lg mx-auto my-12">
        <AlertTriangle className="w-9 h-9 mx-auto mb-3" style={{ color: 'var(--danger)' }} />
        <h2 className="text-lg font-semibold mb-2">Invalid Trace ID</h2>
        <Link to="/traces" className="ap-btn-primary px-4 py-2 text-sm inline-block mt-2">
          Back to Traces
        </Link>
      </div>
    )
  }

  if (isLoading && !trace) {
    return (
      <div className="space-y-6 animate-fade-up">
        <div className="skeleton h-20 w-full" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="skeleton h-52 w-full" />
          <div className="skeleton h-52 w-full" />
          <div className="skeleton h-52 w-full" />
        </div>
      </div>
    )
  }

  if (error || !trace) {
    return (
      <div className="ap-card p-10 text-center max-w-lg mx-auto my-12">
        <AlertTriangle className="w-10 h-10 mx-auto mb-3" style={{ color: 'var(--danger)' }} />
        <h2 className="text-lg font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>
          {error ? error.message : 'Trace not found'}
        </h2>
        <p className="text-sm mb-5" style={{ color: 'var(--text-secondary)' }}>
          The requested trace could not be loaded.
        </p>
        <div className="flex items-center justify-center gap-3">
          <Link to="/traces" className="ap-btn-ghost px-4 py-2 text-sm">
            Back to Traces
          </Link>
          <button type="button" onClick={() => void mutate()} className="ap-btn-primary px-4 py-2 text-sm cursor-pointer">
            Retry
          </button>
        </div>
      </div>
    )
  }

  const maxStepMs = Math.max(
    1,
    ...(trace.steps || []).map((s) => s.duration_ms || 0),
    trace.duration_ms || 0
  )

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header */}
      <div className="ap-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <Link
            to="/traces"
            className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline mb-1"
            style={{ color: 'var(--accent)' }}
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Traces
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg sm:text-xl font-bold font-mono truncate" style={{ color: 'var(--text-primary)' }}>
              {trace.trace_id}
            </h2>
            <StatusPill status={trace.status} />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <BackendStatusBadge isConnected={isConnected} isLoading={healthLoading} database={health?.database} />
          <button
            type="button"
            onClick={() => void handleGetSuggestions()}
            disabled={loadingSuggestions}
            className="ap-btn-primary px-3 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className={`w-3.5 h-3.5 ${loadingSuggestions ? 'animate-spin' : ''}`} />
            {loadingSuggestions ? 'Analyzing…' : 'AI Suggestions'}
          </button>
          <button
            type="button"
            onClick={() => void handleDelete()}
            disabled={deleting}
            className="ap-btn-ghost px-3 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            style={{ color: 'var(--danger)' }}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </button>
        </div>
      </div>

      {suggestionsError && (
        <div
          className="rounded-xl p-3 text-xs border"
          style={{
            background: 'rgba(244,63,94,0.1)',
            borderColor: 'rgba(244,63,94,0.3)',
            color: 'var(--danger)',
          }}
        >
          {suggestionsError}
        </div>
      )}

      {aiSuggestions && (
        <ClientSuggestionsCard
          title="Trace Fix Suggestions"
          subtitle="Diagnostics & AI review tailored to this execution"
          healthScore={aiSuggestions.health_score}
          suggestions={aiSuggestions.suggestions}
          aiSummary={aiSuggestions.ai_summary}
          aiSource={aiSuggestions.source}
        />
      )}

      {/* Summary + Payloads */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="ap-card p-5 space-y-3">
          <h3 className="text-sm font-semibold mb-2" style={{ color: 'var(--text-primary)' }}>
            Trace Summary
          </h3>
          {[
            ['Agent', trace.agent_name],
            ['Duration', formatDuration(trace.duration_ms)],
            ['Started', trace.started_at ? new Date(trace.started_at).toLocaleString() : '—'],
            ['Completed', trace.completed_at ? new Date(trace.completed_at).toLocaleString() : '—'],
            ['Steps', String(trace.steps.length)],
            ['Tool Calls', String(trace.tool_calls.length)],
          ].map(([k, v]) => (
            <div key={k} className="flex items-center justify-between text-sm border-b last:border-b-0 pb-2 last:pb-0" style={{ borderColor: 'var(--border-subtle)' }}>
              <span style={{ color: 'var(--text-muted)' }}>{k}</span>
              <span className="font-mono text-xs text-right" style={{ color: 'var(--text-primary)' }}>{v}</span>
            </div>
          ))}
          {trace.error_message && (
            <div className="mt-3 rounded-lg p-3 text-xs border" style={{ background: 'rgba(244,63,94,0.12)', borderColor: 'rgba(244,63,94,0.3)', color: 'var(--danger)' }}>
              {trace.error_message}
            </div>
          )}
        </div>

        <JsonBlock label="Input Payload" data={trace.input_data} />
        <JsonBlock label="Output Payload" data={trace.output_data} />
      </div>

      {/* Execution Steps Waterfall */}
      <div className="ap-card p-6">
        <div className="flex items-center gap-2 mb-4">
          <Layers className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            Execution Steps Waterfall ({trace.steps.length})
          </h3>
        </div>

        {trace.steps.length === 0 ? (
          <p className="text-sm text-center py-8" style={{ color: 'var(--text-muted)' }}>
            No execution steps recorded for this trace.
          </p>
        ) : (
          <div className="space-y-4">
            {trace.steps.map((step, i) => {
              const barPct = step.duration_ms ? Math.max(6, Math.round((step.duration_ms / maxStepMs) * 100)) : 8
              return (
                <div
                  key={step.id ?? i}
                  className="rounded-xl p-4 border space-y-2.5"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs font-mono px-2 py-0.5 rounded" style={{ background: 'var(--bg-hover)', color: 'var(--accent)' }}>
                        #{i + 1} · {step.step_type}
                      </span>
                      <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {step.step_name}
                      </span>
                      <StatusPill status={step.status} />
                    </div>
                    <span className="text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
                      {formatDuration(step.duration_ms)}
                    </span>
                  </div>

                  {/* Waterfall Bar */}
                  <div className="h-2 rounded-full overflow-hidden" style={{ background: 'rgba(148,163,184,0.12)' }}>
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${barPct}%`,
                        background:
                          step.status === 'failed'
                            ? '#f43f5e'
                            : 'linear-gradient(90deg, #22c55e 0%, #38bdf8 100%)',
                      }}
                    />
                  </div>

                  {step.error_message && (
                    <div className="text-xs" style={{ color: 'var(--danger)' }}>
                      Error: {step.error_message}
                    </div>
                  )}

                  {(step.input_data !== null && step.input_data !== undefined) && (
                    <pre className="text-[11px] font-mono overflow-auto max-h-36 pt-1" style={{ color: 'var(--text-muted)' }}>
                      {JSON.stringify(step.input_data, null, 2)}
                    </pre>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Tool Calls */}
      <div className="ap-card p-6">
        <div className="flex items-center gap-2 mb-4">
          <Wrench className="w-4 h-4" style={{ color: 'var(--accent-secondary)' }} />
          <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            Tool Calls ({trace.tool_calls.length})
          </h3>
        </div>

        {trace.tool_calls.length === 0 ? (
          <p className="text-sm text-center py-8" style={{ color: 'var(--text-muted)' }}>
            No tool calls recorded for this trace.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {trace.tool_calls.map((call, i) => (
              <div
                key={call.id ?? i}
                className="rounded-xl p-4 border space-y-2"
                style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {call.tool_name}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                      {formatDuration(call.duration_ms)}
                    </span>
                    <StatusPill status={call.status} />
                  </div>
                </div>
                {call.error_message && (
                  <p className="text-xs" style={{ color: 'var(--danger)' }}>
                    Error: {call.error_message}
                  </p>
                )}
                <pre className="text-[11px] font-mono overflow-auto max-h-36" style={{ color: 'var(--text-muted)' }}>
                  {JSON.stringify(call.input_data ?? null, null, 2)}
                </pre>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
