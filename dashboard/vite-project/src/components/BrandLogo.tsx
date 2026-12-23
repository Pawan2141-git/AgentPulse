interface BrandLogoProps {
  subtitle?: string
  size?: 'sm' | 'md' | 'lg'
}

export const BrandLogo = ({ subtitle, size = 'md' }: BrandLogoProps) => {
  const boxSize = size === 'lg' ? 'w-11 h-11' : size === 'sm' ? 'w-8 h-8' : 'w-9 h-9'
  const titleSize = size === 'lg' ? 'text-lg' : size === 'sm' ? 'text-sm' : 'text-base'

  return (
    <div className="flex items-center gap-3 select-none">
      <div
        className={`${boxSize} rounded-xl flex items-center justify-center flex-shrink-0 overflow-hidden`}
        style={{
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.12)',
        }}
      >
        <svg viewBox="0 0 64 64" fill="none" className="w-full h-full" aria-hidden="true">
          <rect width="64" height="64" rx="16" fill="#0f172a" />
          <rect x="1.5" y="1.5" width="61" height="61" rx="14.5" stroke="#22c55e" strokeOpacity="0.6" strokeWidth="2.5" />
          <path
            d="M11 34h9l4.3-11L31.4 45l5.4-19 4 8H53"
            stroke="#22c55e"
            strokeWidth="4.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="24.3" cy="23" r="2.8" fill="#86efac" />
        </svg>
      </div>

      <div className="leading-tight min-w-0">
        <div className={`${titleSize} font-bold tracking-tight flex items-center`}>
          <span style={{ color: 'var(--text-primary)' }}>Agent</span>
          <span style={{ color: 'var(--accent)' }}>Pulse</span>
        </div>
        {subtitle && (
          <div className="text-[11px] font-medium truncate mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {subtitle}
          </div>
        )}
      </div>
    </div>
  )
}
