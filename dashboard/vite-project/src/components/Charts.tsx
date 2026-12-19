import { useState } from 'react'
import { type TraceTimelinePoint, type AgentStatsItem, formatDuration } from '../hooks/useApi'

const AGENT_GRADIENTS = [
  { bar: 'linear-gradient(90deg, #06b6d4 0%, #3b82f6 100%)', glow: 'rgba(6, 182, 212, 0.35)', pill: 'rgba(6, 182, 212, 0.14)', text: '#22d3ee' },
  { bar: 'linear-gradient(90deg, #8b5cf6 0%, #ec4899 100%)', glow: 'rgba(139, 92, 246, 0.35)', pill: 'rgba(139, 92, 246, 0.14)', text: '#a78bfa' },
  { bar: 'linear-gradient(90deg, #10b981 0%, #14b8a6 100%)', glow: 'rgba(16, 185, 129, 0.35)', pill: 'rgba(16, 185, 129, 0.14)', text: '#34d399' },
  { bar: 'linear-gradient(90deg, #f59e0b 0%, #f97316 100%)', glow: 'rgba(245, 158, 11, 0.35)', pill: 'rgba(245, 158, 11, 0.14)', text: '#fbbf24' },
  { bar: 'linear-gradient(90deg, #f43f5e 0%, #a855f7 100%)', glow: 'rgba(244, 63, 94, 0.35)', pill: 'rgba(244, 63, 94, 0.14)', text: '#fb7185' },
]

export const VolumeBarChart = ({ data }: { data: TraceTimelinePoint[] }) => {
  const [hovered, setHovered] = useState<number | null>(null)

  if (!data || data.length === 0) {
    const ghostHeights = [28, 52, 40, 74, 58, 86, 46, 64]
    return (
      <div className="h-52 flex flex-col justify-between pt-3">
        <div className="relative flex-1 flex items-end gap-2 px-2 pb-2">
          {ghostHeights.map((h, i) => (
            <div
              key={i}
              className="flex-1 rounded-t-md opacity-25"
              style={{
                height: `${h}%`,
                background:
                  i % 2 === 0
                    ? 'linear-gradient(180deg, #22d3ee 0%, #6366f1 100%)'
                    : 'linear-gradient(180deg, #10b981 0%, #06b6d4 100%)',
              }}
            />
          ))}
          <div className="absolute inset-0 flex items-center justify-center">
            <span
              className="text-xs font-medium px-3 py-1.5 rounded-full border backdrop-blur-sm"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              Awaiting live executions
            </span>
          </div>
        </div>
        <div className="pt-2 border-t text-[11px] font-mono flex justify-between" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
          <span>Completed</span>
          <span>Failed</span>
        </div>
      </div>
    )
  }

  const maxVal = Math.max(1, ...data.map((d) => d.total))

  return (
    <div className="h-52 flex flex-col justify-between pt-4">
      <div className="relative flex-1 flex items-end gap-2 px-1 pb-2">
        {/* Subtle horizontal reference lines */}
        <div className="absolute inset-x-0 top-0 bottom-2 flex flex-col justify-between pointer-events-none">
          {[0, 1, 2].map((line) => (
            <div key={line} className="w-full border-t border-dashed" style={{ borderColor: 'rgba(148, 163, 184, 0.12)' }} />
          ))}
        </div>

        {data.map((point, idx) => {
          const pct = Math.max(10, Math.round((point.total / maxVal) * 100))
          const failRatio = point.total > 0 ? point.failed / point.total : 0
          const completedRatio = point.total > 0 ? point.completed / point.total : 0
          const failPct = Math.round(failRatio * 100)
          const compPct = Math.round(completedRatio * 100)
          const isActive = hovered === idx

          return (
            <div
              key={`${point.bucket}-${idx}`}
              className="relative flex-1 flex flex-col items-center h-full justify-end"
              onMouseEnter={() => setHovered(idx)}
              onMouseLeave={() => setHovered(null)}
            >
              {isActive && (
                <div
                  className="absolute -top-11 z-20 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-medium shadow-xl pointer-events-none"
                  style={{
                    background: 'var(--bg-surface-solid)',
                    border: '1px solid var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <div className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    {point.bucket}
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span style={{ color: '#22d3ee' }}>{point.total} total</span>
                    <span style={{ color: '#10b981' }}>{point.completed} ok</span>
                    {point.failed > 0 && <span style={{ color: '#fb7185' }}>{point.failed} err</span>}
                  </div>
                </div>
              )}

              <div
                className="w-full max-w-[36px] rounded-t-lg overflow-hidden animate-bar-grow relative transition-all duration-150 flex flex-col justify-end"
                style={{
                  height: `${pct}%`,
                  animationDelay: `${idx * 45}ms`,
                  transform: isActive ? 'scaleY(1.05)' : undefined,
                  background: 'linear-gradient(180deg, #818cf8 0%, #6366f1 100%)',
                  boxShadow: isActive ? '0 0 22px rgba(34, 211, 238, 0.4)' : '0 4px 12px -6px rgba(6, 182, 212, 0.3)',
                }}
              >
                {compPct > 0 && (
                  <div
                    style={{
                      height: `${compPct}%`,
                      background: 'linear-gradient(180deg, #22d3ee 0%, #10b981 100%)',
                    }}
                  />
                )}
                {failPct > 0 && (
                  <div
                    style={{
                      height: `${failPct}%`,
                      background: 'linear-gradient(180deg, #fb7185 0%, #e11d48 100%)',
                    }}
                  />
                )}
              </div>
            </div>
          )
        })}
      </div>

      <div
        className="flex items-center justify-between gap-2 pt-2.5 border-t text-[11px] font-mono"
        style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
      >
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ background: 'linear-gradient(135deg, #22d3ee, #10b981)' }} />
            Completed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ background: '#fb7185' }} />
            Failed
          </span>
        </div>
        <span className="truncate">{data[data.length - 1]?.bucket}</span>
      </div>
    </div>
  )
}

export const StatusDonutChart = ({
  completed,
  failed,
  running,
  pending,
}: {
  completed: number
  failed: number
  running: number
  pending: number
}) => {
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null)
  const total = completed + failed + running + pending
  const radius = 56
  const stroke = 14
  const circumference = 2 * Math.PI * radius

  const items = [
    { label: 'Completed', value: completed, color: '#10b981', gradId: 'apDonutComp', start: '#34d399', end: '#06b6d4' },
    { label: 'Failed', value: failed, color: '#fb7185', gradId: 'apDonutFail', start: '#fb7185', end: '#e11d48' },
    { label: 'Running', value: running, color: '#22d3ee', gradId: 'apDonutRun', start: '#38bdf8', end: '#6366f1' },
    { label: 'Pending', value: pending, color: '#fbbf24', gradId: 'apDonutPend', start: '#fbbf24', end: '#f97316' },
  ]

  const activeSegments = items.filter((s) => s.value > 0)
  const hoveredItem = items.find((s) => s.label === hoveredLabel)

  let accumulated = 0

  return (
    <div className="h-52 flex items-center justify-center gap-5 px-2">
      <div className="relative w-36 h-36 flex-shrink-0">
        <svg viewBox="0 0 144 144" className="w-full h-full -rotate-90 overflow-visible">
          <defs>
            {items.map((s) => (
              <linearGradient key={s.gradId} id={s.gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={s.start} />
                <stop offset="100%" stopColor={s.end} />
              </linearGradient>
            ))}
          </defs>
          <circle
            cx="72"
            cy="72"
            r={radius}
            fill="none"
            stroke="rgba(148, 163, 184, 0.14)"
            strokeWidth={stroke}
          />
          {total > 0 &&
            activeSegments.map((seg) => {
              const frac = seg.value / total
              const dash = frac * circumference
              const offset = -accumulated * circumference
              accumulated += frac
              const isHighlighted = hoveredLabel === seg.label
              return (
                <circle
                  key={seg.label}
                  cx="72"
                  cy="72"
                  r={radius}
                  fill="none"
                  stroke={`url(#${seg.gradId})`}
                  strokeWidth={isHighlighted ? stroke + 3 : stroke}
                  strokeDasharray={`${dash} ${circumference}`}
                  strokeDashoffset={offset}
                  strokeLinecap="round"
                  onMouseEnter={() => setHoveredLabel(seg.label)}
                  onMouseLeave={() => setHoveredLabel(null)}
                  style={{
                    cursor: 'pointer',
                    filter: isHighlighted ? `drop-shadow(0 0 8px ${seg.color})` : undefined,
                    transition: 'stroke-dasharray 500ms ease, stroke-dashoffset 500ms ease, stroke-width 180ms ease',
                  }}
                />
              )
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span
            className="text-2xl font-bold font-mono"
            style={{ color: hoveredItem ? hoveredItem.color : 'var(--text-primary)' }}
          >
            {hoveredItem
              ? total > 0
                ? `${Math.round((hoveredItem.value / total) * 100)}%`
                : '0%'
              : total > 0
                ? `${Math.round((completed / total) * 100)}%`
                : '0%'}
          </span>
          <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {hoveredItem ? hoveredItem.label : 'Success'}
          </span>
        </div>
      </div>

      <div className="space-y-2 text-xs min-w-[125px]">
        {items.map((item) => {
          const pct = total > 0 ? Math.round((item.value / total) * 100) : 0
          const isHighlighted = hoveredLabel === item.label
          return (
            <div
              key={item.label}
              onMouseEnter={() => setHoveredLabel(item.label)}
              onMouseLeave={() => setHoveredLabel(null)}
              className="flex items-center justify-between gap-3 px-2 py-1 rounded-lg transition-colors cursor-pointer"
              style={{
                background: isHighlighted ? 'var(--bg-hover)' : 'transparent',
              }}
            >
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: `linear-gradient(135deg, ${item.start}, ${item.end})` }} />
                <span style={{ color: 'var(--text-secondary)' }}>{item.label}</span>
              </div>
              <span className="font-mono font-semibold" style={{ color: 'var(--text-primary)' }}>
                {item.value}
                <span className="text-[10px] ml-1" style={{ color: 'var(--text-muted)' }}>
                  ({pct}%)
                </span>
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export const LatencyAreaChart = ({ data }: { data: TraceTimelinePoint[] }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)
  const points = data.filter((d) => d.avg_duration_ms !== null && d.avg_duration_ms !== undefined)

  if (points.length === 0) {
    return (
      <div className="h-52 flex flex-col justify-between pt-3">
        <div className="relative flex-1 flex items-center justify-center">
          <svg viewBox="0 0 320 120" className="w-full h-32 opacity-30">
            <defs>
              <linearGradient id="apGhostLat" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#22d3ee" />
                <stop offset="50%" stopColor="#818cf8" />
                <stop offset="100%" stopColor="#ec4899" />
              </linearGradient>
            </defs>
            <path
              d="M 10 92 Q 70 40, 140 68 T 250 42 T 310 58"
              fill="none"
              stroke="url(#apGhostLat)"
              strokeWidth="2.5"
              strokeDasharray="6 4"
            />
          </svg>
          <span
            className="absolute text-xs font-medium px-3 py-1.5 rounded-full border backdrop-blur-sm"
            style={{
              background: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            Awaiting latency telemetry
          </span>
        </div>
        <div className="pt-2 border-t text-[11px] font-mono flex justify-between" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
          <span>Peak: —</span>
          <span>Avg: —</span>
        </div>
      </div>
    )
  }

  const width = 340
  const height = 148
  const padX = 18
  const padY = 18
  const values = points.map((p) => p.avg_duration_ms || 0)
  const maxV = Math.max(1, ...values)
  const minV = Math.min(...values)
  const avgV = values.reduce((a, b) => a + b, 0) / values.length
  const range = Math.max(1, maxV - Math.min(0, minV))

  const coords = points.map((p, i) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (i / (points.length - 1)) * (width - padX * 2)
    const y = height - padY - (((p.avg_duration_ms || 0) - Math.min(0, minV)) / range) * (height - padY * 2)
    return { x, y, val: p.avg_duration_ms || 0, bucket: p.bucket }
  })

  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ')
  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x} ${height - padY} L ${coords[0].x} ${height - padY} Z`
      : ''

  const hoveredPoint = hoveredIdx !== null ? coords[hoveredIdx] : null

  return (
    <div className="h-52 flex flex-col justify-between pt-2 relative">
      {hoveredPoint && (
        <div
          className="absolute top-1 right-2 z-20 rounded-lg px-2.5 py-1 text-[11px] font-mono shadow-lg pointer-events-none"
          style={{
            background: 'var(--bg-surface-solid)',
            border: '1px solid var(--border-strong)',
            color: 'var(--text-primary)',
          }}
        >
          {hoveredPoint.bucket}: <span style={{ color: '#22d3ee' }}>{formatDuration(hoveredPoint.val)}</span>
        </div>
      )}

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-38 overflow-visible">
        <defs>
          <linearGradient id="apLatencyStroke" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#22d3ee" />
            <stop offset="50%" stopColor="#818cf8" />
            <stop offset="100%" stopColor="#ec4899" />
          </linearGradient>
          <linearGradient id="apLatencyFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#818cf8" stopOpacity="0.42" />
            <stop offset="55%" stopColor="#22d3ee" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#ec4899" stopOpacity="0.01" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((f) => {
          const y = padY + f * (height - padY * 2)
          return (
            <line
              key={f}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke="rgba(148, 163, 184, 0.14)"
              strokeDasharray="4 4"
            />
          )
        })}
        {areaPath && <path d={areaPath} fill="url(#apLatencyFill)" />}
        {coords.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke="url(#apLatencyStroke)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ filter: 'drop-shadow(0 4px 10px rgba(129, 140, 248, 0.35))' }}
          />
        )}
        {coords.map((c, i) => {
          const active = hoveredIdx === i
          return (
            <circle
              key={i}
              cx={c.x}
              cy={c.y}
              r={active ? 6.5 : 4.5}
              fill={active ? '#ec4899' : '#22d3ee'}
              stroke="#0f172a"
              strokeWidth="2"
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
              style={{ cursor: 'pointer', transition: 'r 150ms ease, fill 150ms ease' }}
            />
          )
        })}
      </svg>

      <div
        className="flex items-center justify-between pt-2.5 border-t text-[11px] font-mono"
        style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
      >
        <span>Min: <strong style={{ color: '#34d399' }}>{formatDuration(minV)}</strong></span>
        <span>Avg: <strong style={{ color: '#818cf8' }}>{formatDuration(avgV)}</strong></span>
        <span>Peak: <strong style={{ color: '#fb7185' }}>{formatDuration(maxV)}</strong></span>
      </div>
    </div>
  )
}

export const AgentBarList = ({ agents }: { agents: AgentStatsItem[] }) => {
  if (!agents || agents.length === 0) {
    return (
      <div className="py-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
        No agent executions recorded yet
      </div>
    )
  }

  const maxTraces = Math.max(1, ...agents.map((a) => a.total_traces))

  return (
    <div className="space-y-4">
      {agents.map((ag, idx) => {
        const widthPct = Math.max(8, Math.round((ag.total_traces / maxTraces) * 100))
        const palette = AGENT_GRADIENTS[idx % AGENT_GRADIENTS.length]
        return (
          <div key={ag.agent_name} className="space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                  {ag.agent_name}
                </span>
                <span
                  className="text-[11px] font-mono px-2 py-0.5 rounded-full"
                  style={{
                    background: palette.pill,
                    color: palette.text,
                  }}
                >
                  {ag.success_rate}% ok
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs font-mono flex-shrink-0" style={{ color: 'var(--text-secondary)' }}>
                <span>{formatDuration(ag.avg_duration_ms)}</span>
                <span style={{ color: palette.text }}>{ag.total_traces} runs</span>
              </div>
            </div>
            <div className="h-2.5 rounded-full overflow-hidden" style={{ background: 'rgba(148, 163, 184, 0.12)' }}>
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${widthPct}%`,
                  transitionDelay: `${idx * 45}ms`,
                  background: palette.bar,
                  boxShadow: `0 0 12px ${palette.glow}`,
                }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}
