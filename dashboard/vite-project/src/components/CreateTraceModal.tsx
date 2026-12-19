import { useState } from 'react'
import { X, Plus, Loader2, CheckCircle2 } from 'lucide-react'
import { createTraceRequest } from '../hooks/useApi'

interface CreateTraceModalProps {
  isOpen: boolean
  onClose: () => void
  onCreated: () => void
}

export const CreateTraceModal = ({ isOpen, onClose, onCreated }: CreateTraceModalProps) => {
  const [agentName, setAgentName] = useState('ResearchAgent')
  const [status, setStatus] = useState('completed')
  const [durationMs, setDurationMs] = useState('420')
  const [prompt, setPrompt] = useState('')
  const [responseText, setResponseText] = useState('')
  const [stepName, setStepName] = useState('reasoning_plan')
  const [toolName, setToolName] = useState('web_search')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)

    if (!agentName.trim()) {
      setError('Agent name is required.')
      return
    }

    const parsedDuration = durationMs.trim() ? Number(durationMs) : null
    if (parsedDuration !== null && (Number.isNaN(parsedDuration) || parsedDuration < 0)) {
      setError('Duration must be a non-negative number.')
      return
    }

    setSubmitting(true)
    try {
      const created = await createTraceRequest({
        agent_name: agentName.trim(),
        status,
        duration_ms: parsedDuration,
        input_data: prompt.trim() ? { prompt: prompt.trim() } : { source: 'dashboard' },
        output_data: responseText.trim() ? { response: responseText.trim() } : { ok: true },
        steps: stepName.trim()
          ? [
              {
                step_name: stepName.trim(),
                step_type: 'reasoning',
                status: status === 'failed' ? 'failed' : 'completed',
                duration_ms: parsedDuration ? Math.round(parsedDuration * 0.6) : 120,
                input_data: { step: stepName.trim() },
              },
            ]
          : [],
        tool_calls: toolName.trim()
          ? [
              {
                tool_name: toolName.trim(),
                status: status === 'failed' ? 'error' : 'success',
                duration_ms: parsedDuration ? Math.round(parsedDuration * 0.4) : 80,
                input_data: { query: prompt.trim() || 'sample query' },
              },
            ]
          : [],
      })
      setSuccess(`Trace ${created.trace_id} recorded successfully!`)
      onCreated()
      setTimeout(() => {
        setSuccess(null)
        setPrompt('')
        setResponseText('')
        onClose()
      }, 900)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create trace')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(2, 6, 23, 0.72)', backdropFilter: 'blur(6px)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="ap-card animate-modal-in w-full max-w-lg p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
              Log New Trace
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              Send a live agent execution directly to the FastAPI backend
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg hover:bg-slate-500/15 transition-colors cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Agent Name *
              </label>
              <input
                type="text"
                value={agentName}
                onChange={(e) => setAgentName(e.target.value)}
                placeholder="e.g. ResearchAgent"
                className="ap-input w-full px-3 py-2 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="ap-input w-full px-3 py-2 text-sm"
              >
                <option value="completed">Completed</option>
                <option value="running">Running</option>
                <option value="pending">Pending</option>
                <option value="failed">Failed</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Duration (ms)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={durationMs}
                onChange={(e) => setDurationMs(e.target.value)}
                className="ap-input w-full px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Step Name
              </label>
              <input
                type="text"
                value={stepName}
                onChange={(e) => setStepName(e.target.value)}
                className="ap-input w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Tool Call
              </label>
              <input
                type="text"
                value={toolName}
                onChange={(e) => setToolName(e.target.value)}
                className="ap-input w-full px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Input Prompt (optional)
            </label>
            <textarea
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Summarize quarterly metrics..."
              className="ap-input w-full px-3 py-2 text-sm resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Output Summary (optional)
            </label>
            <textarea
              rows={2}
              value={responseText}
              onChange={(e) => setResponseText(e.target.value)}
              placeholder="Generated concise report..."
              className="ap-input w-full px-3 py-2 text-sm resize-none"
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

          {success && (
            <div
              className="rounded-lg px-3 py-2 text-xs border flex items-center gap-2"
              style={{ background: 'rgba(16,185,129,0.12)', borderColor: 'rgba(16,185,129,0.3)', color: 'var(--success)' }}
            >
              <CheckCircle2 className="w-4 h-4" />
              {success}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="ap-btn-ghost px-4 py-2 text-sm cursor-pointer">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="ap-btn-primary px-4 py-2 text-sm inline-flex items-center gap-2 cursor-pointer">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Create Trace
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
