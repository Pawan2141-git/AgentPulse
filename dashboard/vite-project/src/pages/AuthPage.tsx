import { useState, type FormEvent } from 'react'
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  User as UserIcon,
  UserPlus,
} from 'lucide-react'
import {
  type AuthUser,
  ApiError,
  forgotPasswordRequest,
  loginRequest,
  registerRequest,
  resetPasswordRequest,
} from '../hooks/useApi'

type AuthMode = 'login' | 'register' | 'forgot'

interface AuthPageProps {
  theme: 'dark' | 'light'
  onToggleTheme: () => void
  onAuthSuccess: (token: string, user: AuthUser) => void
}

export const AuthPage = ({ theme, onToggleTheme, onAuthSuccess }: AuthPageProps) => {
  const [mode, setMode] = useState<AuthMode>('login')
  const [forgotStep, setForgotStep] = useState<'request' | 'reset'>('request')

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [resetCode, setResetCode] = useState('')
  const [devResetCode, setDevResetCode] = useState<string | null>(null)

  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode)
    setError(null)
    setSuccessMsg(null)
    if (nextMode === 'forgot') {
      setForgotStep('request')
      setResetCode('')
      setDevResetCode(null)
    }
  }

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccessMsg(null)

    if (!email.trim() || !password) {
      setError('Please enter both your email and password.')
      return
    }

    setLoading(true)
    try {
      const res = await loginRequest({ email: email.trim(), password })
      onAuthSuccess(res.access_token, res.user)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in right now.')
    } finally {
      setLoading(false)
    }
  }

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccessMsg(null)

    if (fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.')
      return
    }
    if (!email.trim()) {
      setError('Please enter a valid email address.')
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)
    try {
      const res = await registerRequest({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
      })
      onAuthSuccess(res.access_token, res.user)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create account.')
    } finally {
      setLoading(false)
    }
  }

  const handleForgotRequest = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccessMsg(null)

    if (!email.trim()) {
      setError('Enter the email address associated with your account.')
      return
    }

    setLoading(true)
    try {
      const res = await forgotPasswordRequest({ email: email.trim() })
      setSuccessMsg(res.message)
      setDevResetCode(res.dev_reset_code ?? null)
      if (res.dev_reset_code) {
        setResetCode(res.dev_reset_code)
      }
      setForgotStep('reset')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to send reset code.')
    } finally {
      setLoading(false)
    }
  }

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccessMsg(null)

    if (resetCode.trim().length !== 6) {
      setError('Please enter the 6-digit reset code.')
      return
    }
    if (password.length < 6) {
      setError('New password must be at least 6 characters.')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)
    try {
      const res = await resetPasswordRequest({
        email: email.trim(),
        reset_code: resetCode.trim(),
        new_password: password,
      })
      setMode('login')
      setPassword('')
      setConfirmPassword('')
      setResetCode('')
      setDevResetCode(null)
      setSuccessMsg(res.message || 'Password updated. You can now sign in.')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Invalid or expired reset code.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="min-h-screen flex flex-col justify-between px-4 py-8 sm:px-6 relative overflow-hidden"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {/* Subtle ambient background accents */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="absolute -top-32 -left-32 w-96 h-96 rounded-full blur-3xl opacity-20"
          style={{ background: 'radial-gradient(circle, #6366f1 0%, transparent 70%)' }}
        />
        <div
          className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full blur-3xl opacity-15"
          style={{ background: 'radial-gradient(circle, #06b6d4 0%, transparent 70%)' }}
        />
      </div>

      {/* Top bar */}
      <header className="relative z-10 max-w-5xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <Activity className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="font-bold text-base tracking-tight leading-none">AgentPulse</p>
            <p className="text-[11px] font-medium mt-1" style={{ color: 'var(--text-muted)' }}>
              Multi-Agent Telemetry & Tracing
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="ap-btn-ghost p-2.5"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-indigo-500" />
          )}
        </button>
      </header>

      {/* Main Auth Container */}
      <main className="relative z-10 max-w-5xl w-full mx-auto my-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Value Prop */}
        <section className="lg:col-span-6 space-y-6 animate-fade-up">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
            <Sparkles className="w-3.5 h-3.5" />
            Observability Workspace
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
            Trace, inspect, and ship{' '}
            <span className="bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">
              reliable AI agents
            </span>
          </h1>

          <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            Sign in to view live agent execution graphs, tool call latencies, error diagnostics, and
            manage your personal Client API key for SDK instrumentation.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div className="ap-card p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-indigo-400 mb-1">
                <ShieldCheck className="w-4 h-4" />
                Personal Client API Key
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Every account receives an isolated <code className="font-mono">ap_...</code> key
                with one-click rotation in Settings.
              </p>
            </div>
            <div className="ap-card p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-400 mb-1">
                <Activity className="w-4 h-4" />
                Live Agent Runner
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Test prompts directly from the dashboard and inspect step-by-step trace spans.
              </p>
            </div>
          </div>
        </section>

        {/* Right Auth Card */}
        <section className="lg:col-span-6 animate-fade-up">
          <div className="ap-card p-6 sm:p-8 shadow-2xl">
            {/* Mode Tabs (Login / New User) */}
            {mode !== 'forgot' ? (
              <div
                className="grid grid-cols-2 gap-1.5 p-1 rounded-xl mb-6"
                style={{ backgroundColor: 'var(--bg-elevated)' }}
              >
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    mode === 'login'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'hover:opacity-80'
                  }`}
                  style={mode !== 'login' ? { color: 'var(--text-muted)' } : undefined}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                    mode === 'register'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'hover:opacity-80'
                  }`}
                  style={mode !== 'register' ? { color: 'var(--text-muted)' } : undefined}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  New User
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between mb-6">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-400 hover:text-indigo-300 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to Sign In
                </button>
                <span
                  className="text-[11px] font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Account Recovery
                </span>
              </div>
            )}

            {/* Heading */}
            <div className="mb-5">
              <h2 className="text-xl font-bold">
                {mode === 'login' && 'Welcome back'}
                {mode === 'register' && 'Create your account'}
                {mode === 'forgot' &&
                  (forgotStep === 'request' ? 'Forgot password?' : 'Enter reset code')}
              </h2>
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                {mode === 'login' && 'Sign in with your AgentPulse credentials.'}
                {mode === 'register' && 'Register as a new user to start tracing your agents.'}
                {mode === 'forgot' &&
                  (forgotStep === 'request'
                    ? 'We will generate a 6-digit recovery code valid for 15 minutes.'
                    : 'Enter the 6-digit code and choose a new password.')}
              </p>
            </div>

            {/* Alerts */}
            {error && (
              <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-400 text-xs font-medium">
                {error}
              </div>
            )}
            {successMsg && (
              <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-xs font-medium flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}
            {mode === 'forgot' && forgotStep === 'reset' && devResetCode && (
              <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-xs">
                <p className="font-semibold text-indigo-400">Local Dev Reset Code</p>
                <p className="mt-1" style={{ color: 'var(--text-muted)' }}>
                  No SMTP server configured — use code:{' '}
                  <span className="font-mono font-bold text-indigo-300 tracking-widest">
                    {devResetCode}
                  </span>
                </p>
              </div>
            )}

            {/* Sign In Form */}
            {mode === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Email Address</label>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                      style={{ color: 'var(--text-muted)' }}
                    />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      className="ap-input pl-9"
                      required
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold">Password</label>
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                      style={{ color: 'var(--text-muted)' }}
                    />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      autoComplete="current-password"
                      className="ap-input pl-9 pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 opacity-70 hover:opacity-100 cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="ap-btn-primary w-full justify-center py-2.5 text-sm"
                >
                  {loading ? 'Signing in...' : 'Sign In'}
                </button>
              </form>
            )}

            {/* New User Registration Form */}
            {mode === 'register' && (
              <form onSubmit={handleRegister} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Full Name</label>
                  <div className="relative">
                    <UserIcon
                      className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                      style={{ color: 'var(--text-muted)' }}
                    />
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Aarav Sharma"
                      autoComplete="name"
                      className="ap-input pl-9"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Email Address</label>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                      style={{ color: 'var(--text-muted)' }}
                    />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      className="ap-input pl-9"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Password</label>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                      style={{ color: 'var(--text-muted)' }}
                    />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      autoComplete="new-password"
                      className="ap-input pl-9 pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 opacity-70 hover:opacity-100 cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Confirm Password</label>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                      style={{ color: 'var(--text-muted)' }}
                    />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      autoComplete="new-password"
                      className="ap-input pl-9"
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="ap-btn-primary w-full justify-center py-2.5 text-sm"
                >
                  {loading ? 'Creating account...' : 'Create Account'}
                </button>
              </form>
            )}

            {/* Forgot Password Step 1: Request Code */}
            {mode === 'forgot' && forgotStep === 'request' && (
              <form onSubmit={handleForgotRequest} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Registered Email</label>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                      style={{ color: 'var(--text-muted)' }}
                    />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      className="ap-input pl-9"
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="ap-btn-primary w-full justify-center py-2.5 text-sm"
                >
                  {loading ? 'Generating code...' : 'Send Reset Code'}
                </button>
              </form>
            )}

            {/* Forgot Password Step 2: Verify Code & Set New Password */}
            {mode === 'forgot' && forgotStep === 'reset' && (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">6-Digit Reset Code</label>
                  <div className="relative">
                    <KeyRound
                      className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                      style={{ color: 'var(--text-muted)' }}
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      className="ap-input pl-9 font-mono tracking-widest"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">New Password</label>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                      style={{ color: 'var(--text-muted)' }}
                    />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      autoComplete="new-password"
                      className="ap-input pl-9 pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 opacity-70 hover:opacity-100 cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Confirm New Password</label>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                      style={{ color: 'var(--text-muted)' }}
                    />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      autoComplete="new-password"
                      className="ap-input pl-9"
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="ap-btn-primary w-full justify-center py-2.5 text-sm"
                >
                  {loading ? 'Updating password...' : 'Reset Password'}
                </button>
              </form>
            )}
          </div>
        </section>
      </main>

      <footer
        className="relative z-10 max-w-5xl w-full mx-auto text-center text-xs"
        style={{ color: 'var(--text-muted)' }}
      >
        AgentPulse Observability • Secured with PBKDF2-SHA256 & HMAC Bearer Tokens
      </footer>
    </div>
  )
}
