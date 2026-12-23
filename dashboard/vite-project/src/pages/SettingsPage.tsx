import { useState } from 'react'
import { Check, Copy, Eye, EyeOff, KeyRound, Save, Server, Terminal, RefreshCw, RotateCw } from 'lucide-react'
import {
  type AuthUser,
  ApiError,
  useHealth,
  getApiBase,
  setApiBase,
  getRefreshInterval,
  setRefreshInterval,
  rotateApiKeyRequest,
} from '../hooks/useApi'
import { BackendStatusBadge } from '../components/BackendStatusBadge'

const SDK_SNIPPET = `import os
from agentpulse import Tracer

# Copy your personal key from Account & Client API Key above
with Tracer(agent_name="ResearchAgent", api_key=os.environ["AGENTPULSE_API_KEY"]) as tracer:
    with tracer.step("plan", step_type="reasoning") as step:
        step.complete(output_data={"plan": "Gather AI observability metrics"})
    with tracer.tool_call("web_search") as tool:
        tool.complete(output_data={"results": ["AgentPulse Docs"]})`

const CURL_SNIPPET = `curl -X POST http://127.0.0.1:8000/api/v1/traces \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: YOUR_AP_API_KEY" \\
  -d '{"agent_name":"ResearchAgent","status":"completed","duration_ms":340}'`

interface SettingsPageProps {
  user?: AuthUser
  onUserUpdated?: (user: AuthUser) => void
}

export const SettingsPage = ({ user, onUserUpdated }: SettingsPageProps) => {
  const { health, isConnected, isLoading, mutate } = useHealth()
  const [baseUrl, setBaseUrl] = useState(getApiBase())
  const [refreshMs, setRefreshMs] = useState(String(getRefreshInterval()))
  const [savedMsg, setSavedMsg] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [showApiKey, setShowApiKey] = useState(false)
  const [rotating, setRotating] = useState(false)
  const [rotateError, setRotateError] = useState<string | null>(null)

  const handleRotateKey = async () => {
    setRotating(true)
    setRotateError(null)
    try {
      const updated = await rotateApiKeyRequest()
      onUserUpdated?.(updated)
      setShowApiKey(true)
    } catch (err) {
      setRotateError(err instanceof ApiError ? err.message : 'Failed to rotate API key.')
    } finally {
      setRotating(false)
    }
  }

  const maskedApiKey = user?.api_key
    ? `${user.api_key.slice(0, 7)}${'•'.repeat(Math.max(8, user.api_key.length - 11))}${user.api_key.slice(-4)}`
    : ''

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    setApiBase(baseUrl)
    const parsed = Number(refreshMs)
    if (Number.isFinite(parsed) && parsed >= 0) {
      setRefreshInterval(parsed)
    }
    setSavedMsg('Settings saved. Refreshing connection…')
    void mutate()
    setTimeout(() => setSavedMsg(null), 2200)
  }

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      setTimeout(() => setCopiedKey(null), 1400)
    } catch {
      // ignore
    }
  }

  return (
    <div className="max-w-4xl space-y-6 animate-fade-up">
      {/* Account & Client API Key */}
      {user && (
        <div className="ap-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-emerald-500/15">
                <KeyRound className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Account &amp; Client API Key
                </h2>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Signed in as <span className="font-medium">{user.full_name}</span> ({user.email})
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRotateKey}
              disabled={rotating}
              className="ap-btn-ghost px-3 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCw className={`w-3.5 h-3.5 ${rotating ? 'animate-spin' : ''}`} />
              {rotating ? 'Rotating…' : 'Rotate Key'}
            </button>
          </div>

          {rotateError && (
            <div className="mb-3 px-3 py-2 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-400 text-xs">
              {rotateError}
            </div>
          )}

          <div
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 border"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <code className="text-xs font-mono break-all" style={{ color: 'var(--text-primary)' }}>
              {showApiKey ? user.api_key : maskedApiKey}
            </code>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowApiKey((prev) => !prev)}
                className="ap-btn-ghost px-2.5 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                {showApiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {showApiKey ? 'Hide' : 'Reveal'}
              </button>
              <button
                type="button"
                onClick={() => copyText('apikey', user.api_key)}
                className="ap-btn-ghost px-2.5 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedKey === 'apikey' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy Key
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Backend Config */}
      <div className="ap-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'rgba(34,211,238,0.12)' }}>
              <Server className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            </div>
            <div>
              <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                Backend Connection
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Leave API Base URL empty to use Vite proxy (/api → http://127.0.0.1:8000)
              </p>
            </div>
          </div>
          <BackendStatusBadge isConnected={isConnected} isLoading={isLoading} database={health?.database} />
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                API Base URL (optional override)
              </label>
              <input
                type="url"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="Default: Vite proxy (http://127.0.0.1:8000)"
                className="ap-input w-full px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Auto-Refresh Interval
              </label>
              <select
                value={refreshMs}
                onChange={(e) => setRefreshMs(e.target.value)}
                className="ap-input w-full px-3 py-2 text-sm"
              >
                <option value="5000">Every 5 seconds</option>
                <option value="15000">Every 15 seconds</option>
                <option value="30000">Every 30 seconds</option>
                <option value="60000">Every 60 seconds</option>
                <option value="0">Manual only</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button type="submit" className="ap-btn-primary px-4 py-2 text-sm inline-flex items-center gap-2 cursor-pointer">
              <Save className="w-4 h-4" />
              Save Settings
            </button>
            <button
              type="button"
              onClick={() => void mutate()}
              className="ap-btn-ghost px-4 py-2 text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Test Connection
            </button>
            {savedMsg && (
              <span className="text-xs font-medium" style={{ color: 'var(--success)' }}>
                {savedMsg}
              </span>
            )}
          </div>
        </form>
      </div>

      {/* SDK Quickstart */}
      <div className="ap-card p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'rgba(34,197,94,0.14)' }}>
            <Terminal className="w-5 h-5" style={{ color: 'var(--accent-secondary)' }} />
          </div>
          <div>
            <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
              Quick Integration Snippets
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Available endpoints: GET /api/v1/health/db · GET/POST /api/v1/traces · GET /api/v1/traces/stats · DELETE /api/v1/traces/:id
            </p>
          </div>
        </div>

        <div className="space-y-4">
          {[
            { id: 'py', title: 'Python SDK', code: SDK_SNIPPET },
            { id: 'curl', title: 'cURL Example', code: CURL_SNIPPET },
          ].map((block) => (
            <div key={block.id}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                  {block.title}
                </span>
                <button
                  type="button"
                  onClick={() => void copyText(block.id, block.code)}
                  className="ap-btn-ghost px-2.5 py-1 text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedKey === block.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey === block.id ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre
                className="text-xs font-mono rounded-xl p-4 overflow-x-auto border"
                style={{
                  background: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                {block.code}
              </pre>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
