import useSWR from 'swr'

export interface ExecutionStep {
  id?: number
  trace_id?: string
  step_name: string
  step_type: string
  input_data?: unknown
  output_data?: unknown
  status: string
  started_at?: string | null
  completed_at?: string | null
  duration_ms?: number | null
  error_message?: string | null
}

export interface ToolCall {
  id?: number
  trace_id?: string
  tool_name: string
  input_data?: unknown
  output_data?: unknown
  status: string
  duration_ms?: number | null
  error_message?: string | null
}

export interface TraceSummary {
  id: number
  trace_id: string
  agent_name: string
  status: string
  input_data?: unknown
  output_data?: unknown
  started_at: string
  completed_at?: string | null
  duration_ms?: number | null
  error_message?: string | null
}

export interface TraceDetail extends TraceSummary {
  steps: ExecutionStep[]
  tool_calls: ToolCall[]
}

export interface PaginatedTraces {
  items: TraceSummary[]
  total: number
  page: number
  page_size: number
  total_pages: number
}

export interface AgentStatsItem {
  agent_name: string
  total_traces: number
  completed: number
  failed: number
  running: number
  pending: number
  success_rate: number
  avg_duration_ms: number | null
  last_seen: string | null
}

export interface TraceTimelinePoint {
  bucket: string
  total: number
  completed: number
  failed: number
  avg_duration_ms: number | null
}

export interface TraceStats {
  total_traces: number
  completed_count: number
  failed_count: number
  running_count: number
  pending_count: number
  success_rate: number
  avg_duration_ms: number | null
  p95_duration_ms: number | null
  total_steps: number
  total_tool_calls: number
  unique_agents: number
  status_breakdown: Record<string, number>
  agents: AgentStatsItem[]
  timeline: TraceTimelinePoint[]
}

export interface HealthResponse {
  status: string
  service: string
  database?: string
}

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export interface AuthUser {
  id: number
  full_name: string
  email: string
  api_key: string
  is_active: boolean
  created_at: string
}

export interface AuthTokenResponse {
  access_token: string
  token_type: string
  user: AuthUser
}

export interface ForgotPasswordResponse {
  ok: boolean
  message: string
  dev_reset_code?: string | null
}

export interface MessageResponse {
  ok: boolean
  message: string
}

export interface SuggestionItem {
  id: string
  severity: 'critical' | 'warning' | 'tip' | 'healthy' | string
  category: string
  title: string
  description: string
  action: string
  impact: string
  agent_name?: string | null
  metric_value?: string | null
}

export interface WorkspaceSuggestions {
  health_score: number
  total_analyzed: number
  suggestions: SuggestionItem[]
}

export interface TraceSuggestions {
  trace_id: string
  health_score: number
  ai_summary?: string | null
  source: string
  suggestions: SuggestionItem[]
}

const API_BASE_KEY = 'agentpulse_api_base'
const REFRESH_MS_KEY = 'agentpulse_refresh_ms'
const AUTH_TOKEN_KEY = 'agentpulse_auth_token'
const AUTH_USER_KEY = 'agentpulse_auth_user'

export const getStoredToken = (): string | null => {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY)
  } catch {
    return null
  }
}

export const getStoredUser = (): AuthUser | null => {
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY)
    return raw ? (JSON.parse(raw) as AuthUser) : null
  } catch {
    return null
  }
}

export const setAuthSession = (token: string, user: AuthUser): void => {
  try {
    localStorage.setItem(AUTH_TOKEN_KEY, token)
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user))
  } catch {
    // ignore storage errors
  }
}

export const setStoredUser = (user: AuthUser): void => {
  try {
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user))
  } catch {
    // ignore storage errors
  }
}

export const clearAuthSession = (): void => {
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY)
    localStorage.removeItem(AUTH_USER_KEY)
  } catch {
    // ignore storage errors
  }
}

const authHeaders = (includeJson = true): Record<string, string> => {
  const headers: Record<string, string> = {}
  if (includeJson) headers['Content-Type'] = 'application/json'
  const token = getStoredToken()
  if (token) headers['Authorization'] = `Bearer ${token}`
  return headers
}

const notifyUnauthorized = (status: number): void => {
  if (status === 401 && getStoredToken()) {
    clearAuthSession()
    window.dispatchEvent(new CustomEvent('agentpulse:unauthorized'))
  }
}

export const getApiBase = (): string => {
  const envBase = (import.meta.env.VITE_API_BASE_URL as string | undefined) || ''
  try {
    return (localStorage.getItem(API_BASE_KEY) || envBase).trim().replace(/\/+$/, '')
  } catch {
    return envBase.trim().replace(/\/+$/, '')
  }
}

export const setApiBase = (url: string): void => {
  try {
    const cleaned = url.trim().replace(/\/+$/, '')
    if (cleaned) localStorage.setItem(API_BASE_KEY, cleaned)
    else localStorage.removeItem(API_BASE_KEY)
  } catch {
    // ignore storage errors
  }
}

export const getRefreshInterval = (): number => {
  try {
    const raw = Number(localStorage.getItem(REFRESH_MS_KEY))
    return Number.isFinite(raw) && raw >= 0 ? raw : 15000
  } catch {
    return 15000
  }
}

export const setRefreshInterval = (ms: number): void => {
  try {
    localStorage.setItem(REFRESH_MS_KEY, String(ms))
  } catch {
    // ignore storage errors
  }
}

const apiUrl = (path: string): string => `${getApiBase()}${path}`

const parseErrorDetail = async (res: Response, fallback: string): Promise<string> => {
  let detail = `${fallback} (${res.status})`
  try {
    const errBody = await res.json()
    if (errBody?.detail) detail = String(errBody.detail)
  } catch {
    // ignore non-JSON error bodies
  }
  return detail
}

const fetcher = async <T>(path: string): Promise<T> => {
  const res = await fetch(apiUrl(path), {
    headers: authHeaders(true),
  })
  if (!res.ok) {
    notifyUnauthorized(res.status)
    throw new ApiError(await parseErrorDetail(res, 'Request failed'), res.status)
  }
  return (await res.json()) as T
}

export const createTraceRequest = async (payload: {
  agent_name: string
  status: string
  duration_ms?: number | null
  input_data?: unknown
  output_data?: unknown
  error_message?: string | null
  steps?: Array<{
    step_name: string
    step_type: string
    status: string
    duration_ms?: number | null
    input_data?: unknown
    output_data?: unknown
    error_message?: string | null
  }>
  tool_calls?: Array<{
    tool_name: string
    status: string
    duration_ms?: number | null
    input_data?: unknown
    output_data?: unknown
    error_message?: string | null
  }>
}): Promise<TraceDetail> => {
  const res = await fetch(apiUrl('/api/v1/traces'), {
    method: 'POST',
    headers: authHeaders(true),
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    notifyUnauthorized(res.status)
    throw new ApiError(await parseErrorDetail(res, 'Failed to create trace'), res.status)
  }
  return (await res.json()) as TraceDetail
}

export const deleteTraceRequest = async (traceId: string): Promise<void> => {
  const res = await fetch(apiUrl(`/api/v1/traces/${encodeURIComponent(traceId)}`), {
    method: 'DELETE',
    headers: authHeaders(false),
  })
  if (!res.ok && res.status !== 204) {
    notifyUnauthorized(res.status)
    throw new ApiError(await parseErrorDetail(res, 'Failed to delete trace'), res.status)
  }
}

export const runAgentRequest = async (payload: {
  agent_name: string
  prompt: string
  model?: string
}): Promise<TraceDetail> => {
  const res = await fetch(apiUrl('/api/v1/traces/run'), {
    method: 'POST',
    headers: authHeaders(true),
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    notifyUnauthorized(res.status)
    throw new ApiError(await parseErrorDetail(res, 'Failed to run agent'), res.status)
  }
  return (await res.json()) as TraceDetail
}

export const registerRequest = async (payload: {
  full_name: string
  email: string
  password: string
}): Promise<AuthTokenResponse> => {
  const res = await fetch(apiUrl('/api/v1/auth/register'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    throw new ApiError(await parseErrorDetail(res, 'Registration failed'), res.status)
  }
  return (await res.json()) as AuthTokenResponse
}

export const loginRequest = async (payload: {
  email: string
  password: string
}): Promise<AuthTokenResponse> => {
  const res = await fetch(apiUrl('/api/v1/auth/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    throw new ApiError(await parseErrorDetail(res, 'Sign in failed'), res.status)
  }
  return (await res.json()) as AuthTokenResponse
}

export const fetchMeRequest = async (): Promise<AuthUser> => {
  const res = await fetch(apiUrl('/api/v1/auth/me'), {
    headers: authHeaders(true),
  })
  if (!res.ok) {
    throw new ApiError(await parseErrorDetail(res, 'Session expired'), res.status)
  }
  return (await res.json()) as AuthUser
}

export const rotateApiKeyRequest = async (): Promise<AuthUser> => {
  const res = await fetch(apiUrl('/api/v1/auth/api-key/rotate'), {
    method: 'POST',
    headers: authHeaders(true),
  })
  if (!res.ok) {
    notifyUnauthorized(res.status)
    throw new ApiError(await parseErrorDetail(res, 'Failed to rotate API key'), res.status)
  }
  return (await res.json()) as AuthUser
}

export const forgotPasswordRequest = async (payload: {
  email: string
}): Promise<ForgotPasswordResponse> => {
  const res = await fetch(apiUrl('/api/v1/auth/forgot-password'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    throw new ApiError(await parseErrorDetail(res, 'Reset request failed'), res.status)
  }
  return (await res.json()) as ForgotPasswordResponse
}

export const resetPasswordRequest = async (payload: {
  email: string
  reset_code: string
  new_password: string
}): Promise<MessageResponse> => {
  const res = await fetch(apiUrl('/api/v1/auth/reset-password'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    throw new ApiError(await parseErrorDetail(res, 'Password reset failed'), res.status)
  }
  return (await res.json()) as MessageResponse
}

export const useTraces = (page = 1, pageSize = 20, agentName?: string, statusFilter?: string) => {
  const query = new URLSearchParams({
    page: page.toString(),
    page_size: pageSize.toString(),
  })
  if (agentName?.trim()) query.set('agent_name', agentName.trim())
  if (statusFilter?.trim()) query.set('status', statusFilter.trim())

  const { data, error, isLoading, isValidating, mutate } = useSWR<PaginatedTraces>(
    `/api/v1/traces?${query.toString()}`,
    fetcher,
    { refreshInterval: getRefreshInterval(), revalidateOnFocus: true }
  )

  return {
    traces: data?.items ?? [],
    total: data?.total ?? 0,
    page: data?.page ?? page,
    pageSize: data?.page_size ?? pageSize,
    totalPages: Math.max(1, data?.total_pages ?? 1),
    isLoading,
    isValidating,
    error: error instanceof Error ? error : undefined,
    mutate,
  }
}

export const useTraceStats = () => {
  const { data, error, isLoading, isValidating, mutate } = useSWR<TraceStats>(
    '/api/v1/traces/stats',
    fetcher,
    { refreshInterval: getRefreshInterval(), revalidateOnFocus: true }
  )
  return {
    stats: data ?? null,
    isLoading,
    isValidating,
    error: error instanceof Error ? error : undefined,
    mutate,
  }
}

export const useTrace = (traceId?: string) => {
  const key = traceId ? `/api/v1/traces/${encodeURIComponent(traceId)}` : null
  const { data, error, isLoading, isValidating, mutate } = useSWR<TraceDetail>(key, fetcher)
  return {
    trace: data ?? null,
    isLoading,
    isValidating,
    error: error instanceof Error ? error : undefined,
    mutate,
  }
}

export const useHealth = () => {
  const { data, error, isLoading, isValidating, mutate } = useSWR<HealthResponse>(
    '/api/v1/health/db',
    fetcher,
    { refreshInterval: 15000, shouldRetryOnError: true }
  )

  const isConnected = !error && data?.status === 'healthy'
  return {
    health: data ?? null,
    isConnected,
    isLoading,
    isValidating,
    error: error instanceof Error ? error : undefined,
    mutate,
  }
}

export const useSuggestions = () => {
  const { data, error, isLoading, isValidating, mutate } = useSWR<WorkspaceSuggestions>(
    '/api/v1/traces/suggestions',
    fetcher,
    { refreshInterval: getRefreshInterval(), revalidateOnFocus: true }
  )

  return {
    suggestionsData: data ?? null,
    isLoading,
    isValidating,
    error: error instanceof Error ? error : undefined,
    mutate,
  }
}

export const fetchWorkspaceAiSuggestions = async (): Promise<TraceSuggestions> => {
  const res = await fetch(apiUrl('/api/v1/traces/suggestions/ai'), {
    method: 'POST',
    headers: authHeaders(true),
  })
  if (!res.ok) {
    notifyUnauthorized(res.status)
    throw new ApiError(await parseErrorDetail(res, 'Failed to run AI review'), res.status)
  }
  return (await res.json()) as TraceSuggestions
}

export const fetchTraceSuggestions = async (
  traceId: string,
  useAi = true
): Promise<TraceSuggestions> => {
  const res = await fetch(
    apiUrl(`/api/v1/traces/${encodeURIComponent(traceId)}/suggestions?use_ai=${useAi}`),
    {
      method: 'POST',
      headers: authHeaders(true),
    }
  )
  if (!res.ok) {
    notifyUnauthorized(res.status)
    throw new ApiError(await parseErrorDetail(res, 'Failed to generate suggestions'), res.status)
  }
  return (await res.json()) as TraceSuggestions
}

export const formatDuration = (ms?: number | null): string => {
  if (ms === null || ms === undefined || Number.isNaN(ms)) return '—'
  if (ms < 1000) return `${Math.round(ms)} ms`
  if (ms < 60000) return `${(ms / 1000).toFixed(2)} s`
  return `${(ms / 60000).toFixed(1)} m`
}

export const formatRelativeTime = (iso?: string | null): string => {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const diff = Date.now() - d.getTime()
  const sec = Math.floor(diff / 1000)
  if (sec < 60) return `${Math.max(1, sec)}s ago`
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min}m ago`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr}h ago`
  const day = Math.floor(hr / 24)
  if (day < 30) return `${day}d ago`
  return d.toLocaleDateString()
}
