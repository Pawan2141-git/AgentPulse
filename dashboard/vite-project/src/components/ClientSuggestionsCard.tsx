import { AlertTriangle, CheckCircle2, Lightbulb, ShieldAlert, Sparkles } from 'lucide-react'
import { type SuggestionItem } from '../hooks/useApi'

interface ClientSuggestionsCardProps {
  title?: string
  subtitle?: string
  healthScore: number
  suggestions: SuggestionItem[]
  totalAnalyzed?: number
  aiSummary?: string | null
  aiSource?: string | null
  headerAction?: React.ReactNode
}

const severityStyles = (severity: string) => {
  switch (severity) {
    case 'critical':
      return {
        label: 'Critical',
        color: '#f43f5e',
        bg: 'rgba(244, 63, 94, 0.12)',
        border: 'rgba(244, 63, 94, 0.3)',
        Icon: ShieldAlert,
      }
    case 'warning':
      return {
        label: 'Warning',
        color: '#f59e0b',
        bg: 'rgba(245, 158, 11, 0.12)',
        border: 'rgba(245, 158, 11, 0.3)',
        Icon: AlertTriangle,
      }
    case 'healthy':
      return {
        label: 'Healthy',
        color: '#10b981',
        bg: 'rgba(16, 185, 129, 0.12)',
        border: 'rgba(16, 185, 129, 0.3)',
        Icon: CheckCircle2,
      }
    default:
      return {
        label: 'Tip',
        color: '#38bdf8',
        bg: 'rgba(56, 189, 248, 0.12)',
        border: 'rgba(56, 189, 248, 0.3)',
        Icon: Lightbulb,
      }
  }
}

export const ClientSuggestionsCard = ({
  title = 'Client Suggestions & Health Insights',
  subtitle = 'Actionable fixes automatically generated from your traces',
  healthScore,
  suggestions,
  totalAnalyzed,
  aiSummary,
  aiSource,
  headerAction,
}: ClientSuggestionsCardProps) => {
  const scoreColor =
    healthScore >= 85 ? '#10b981' : healthScore >= 60 ? '#f59e0b' : '#f43f5e'

  return (
    <div className="ap-card p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'rgba(34, 197, 94, 0.14)' }}
          >
            <Sparkles className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
              {title}
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {subtitle}
              {typeof totalAnalyzed === 'number' && totalAnalyzed > 0
                ? ` · Analyzed ${totalAnalyzed} trace${totalAnalyzed === 1 ? '' : 's'}`
                : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div
            className="px-3 py-1.5 rounded-xl border flex items-center gap-2"
            style={{
              background: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
              Health Score
            </span>
            <span className="text-sm font-bold font-mono" style={{ color: scoreColor }}>
              {healthScore}/100
            </span>
          </div>
          {headerAction}
        </div>
      </div>

      {aiSummary && (
        <div
          className="rounded-xl p-4 border text-xs leading-relaxed space-y-1.5"
          style={{
            background: 'rgba(34, 197, 94, 0.08)',
            borderColor: 'rgba(34, 197, 94, 0.28)',
            color: 'var(--text-primary)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-emerald-400 inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              AI Review Summary
            </span>
            {aiSource && (
              <span className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
                via {aiSource}
              </span>
            )}
          </div>
          <p className="whitespace-pre-line">{aiSummary}</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {suggestions.map((item) => {
          const st = severityStyles(item.severity)
          const Icon = st.Icon
          return (
            <div
              key={item.id}
              className="rounded-xl p-4 border flex flex-col gap-2.5 transition-all hover:border-cyan-500/40"
              style={{
                background: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide inline-flex items-center gap-1 flex-shrink-0"
                    style={{
                      color: st.color,
                      background: st.bg,
                      border: `1px solid ${st.border}`,
                    }}
                  >
                    <Icon className="w-3 h-3" />
                    {st.label}
                  </span>
                  <span className="text-[10px] uppercase tracking-wider font-medium truncate" style={{ color: 'var(--text-muted)' }}>
                    {item.category}
                  </span>
                </div>
                {item.metric_value && (
                  <span className="font-mono text-[11px] font-semibold flex-shrink-0" style={{ color: st.color }}>
                    {item.metric_value}
                  </span>
                )}
              </div>

              <h3 className="text-sm font-semibold leading-snug" style={{ color: 'var(--text-primary)' }}>
                {item.title}
              </h3>

              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {item.description}
              </p>

              <div
                className="mt-auto pt-2.5 border-t text-xs space-y-1"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div>
                  <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                    Suggested Fix:{' '}
                  </span>
                  <span style={{ color: 'var(--text-primary)' }}>{item.action}</span>
                </div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Expected impact: <span className="font-medium">{item.impact}</span>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
