import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { X, Play, Loader2, Sparkles, ArrowRight, CheckCircle2 } from 'lucide-react'
import { runAgentRequest, formatDuration, type TraceDetail } from '../hooks/useApi'

interface RunAgentModalProps {
  isOpen: boolean
  onClose: () => void
  onCompleted: () => void
}

const PRESET_AGENTS = ['ResearchAgent', 'SupportAgent', 'CodeReviewer', 'DataAnalyst']
const SAMPLE_PROMPTS = [
  'Explain how AI observability helps debug agent tool calls in 3 bullets.',
  'Draft a polite 2-line reply to a customer asking about an invoice refund.',
  'List 3 best practices for keeping Python FastAPI endpoints fast.',
]

export const RunAgentModal = ({ isOpen, onClose, onCompleted }: RunAgentModalProps) => {
  const navigate = useNavigate()
  const [agentName, setAgentName] = useState('ResearchAgent')
  const [model, setModel] = useState('unlimited')
  const [prompt, setPrompt] = useState(SAMPLE_PROMPTS[0])
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<TraceDetail | null>(null)

  if (!isOpen) return null

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setResult(null)

    if (!agentName.trim() || !prompt.trim()) {
      setError('Both Agent Name and Prompt are required.')
      return
    }

    setRunning(true)
    try {
      const trace = await runAgentRequest({
        agent_name: agentName.trim(),
        prompt: prompt.trim(),
        model,
      })
      setResult(trace)
      onCompleted()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to run agent')
    } finally {
      setRunning(false)
    }
  }

  const outData = (result?.output_data ?? {}) as {
    reply?: string
    routed_model?: string
    gateway?: string
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(2, 6, 23, 0.72)', backdropFilter: 'blur(6px)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !running) onClose()
      }}
    >
      <div className="ap-card animate-modal-in w-full max-w-xl p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{ background: 'rgba(34, 211, 238, 0.14)', color: 'var(--accent)' }}
            >
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                Run Live Agent
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Test an AI agent directly in the app and stream its trace to the dashboard
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={running}
            aria-label="Close modal"
            className="p-2 rounded-lg hover:bg-slate-500/15 transition-colors cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleRun} className="space-y-4">
          {/* Preset Agent Pills */}
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Choose or Enter Agent Name
            </label>
            <div className="flex flex-wrap gap-2 mb-2">
              {PRESET_AGENTS.map((name) => {
                const active = agentName === name
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setAgentName(name)}
                    className="px-2.5 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer"
                    style={{
                      background: active ? 'var(--bg-hover)' : 'var(--bg-elevated)',
                      borderColor: active ? 'var(--border-strong)' : 'var(--border-subtle)',
                      color: active ? 'var(--accent)' : 'var(--text-secondary)',
                    }}
                  >
                    {name}
                  </button>
                )
              })}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={agentName}
                onChange={(e) => setAgentName(e.target.value)}
                placeholder="Agent name"
                className="ap-input w-full px-3 py-2 text-sm"
                required
              />
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="ap-input w-full px-3 py-2 text-sm"
              >
                <option value="unlimited">unlimited (Local Ollama + Fallback)</option>
                <option value="qwen2.5:1.5b">qwen2.5:1.5b (Direct Local)</option>
                <option value="auto">auto (Pooled Free + Local)</option>
              </select>
            </div>
          </div>

          {/* Sample Prompts */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Prompt
              </label>
              <div className="flex gap-2">
                {SAMPLE_PROMPTS.map((sp, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setPrompt(sp)}
                    className="text-[11px] hover:underline cursor-pointer"
                    style={{ color: 'var(--accent)' }}
                  >
                    Sample {i + 1}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask the agent to do something..."
              className="ap-input w-full px-3 py-2 text-sm resize-none"
              required
            />
          </div>

          {error && (
            <div
              className="rounded-lg px-3 py-2 text-xs border"
              style={{ background: 'rgba(244,63,94,0.12)', borderColor: 'rgba(244,63,94,0.3)', color: 'var(--danger)' }}
            >
              {error}
            </div>
          )}

          {result && (
            <div
              className="rounded-xl p-4 border space-y-2.5 animate-fade-up"
              style={{ background: 'var(--bg-elevated)', borderColor: 'rgba(16,185,129,0.35)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: 'var(--success)' }}>
                  <CheckCircle2 className="w-4 h-4" />
                  Trace {result.trace_id} recorded
                </span>
                <span className="font-mono" style={{ color: 'var(--text-muted)' }}>
                  {outData.gateway || 'gateway'} · {outData.routed_model || model} · {formatDuration(result.duration_ms)}
                </span>
              </div>
              <p className="text-sm whitespace-pre-wrap leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                {outData.reply || 'Completed.'}
              </p>
              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    const id = result.trace_id
                    onClose()
                    navigate(`/traces/${encodeURIComponent(id)}`)
                  }}
                  className="text-xs font-medium inline-flex items-center gap-1 hover:underline cursor-pointer"
                  style={{ color: 'var(--accent)' }}
                >
                  Open Trace Waterfall <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} disabled={running} className="ap-btn-ghost px-4 py-2 text-sm cursor-pointer">
              Close
            </button>
            <button type="submit" disabled={running} className="ap-btn-primary px-4 py-2 text-sm inline-flex items-center gap-2 cursor-pointer">
              {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              {running ? 'Running Agent…' : 'Run Agent'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
