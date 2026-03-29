export default function CitationPanel({ sources }) {
  if (!sources || sources.length === 0) return null

  return (
    <div style={{
      marginTop: 4, border: '1px solid var(--border)',
      borderRadius: 8, overflow: 'hidden', background: 'var(--surface)',
    }}>
      {/* Header */}
      <div style={{
        padding: '8px 14px', background: 'var(--surface3)',
        fontSize: 10, fontFamily: 'var(--mono)', color: 'var(--muted)',
        letterSpacing: '0.8px', textTransform: 'uppercase',
        display: 'flex', alignItems: 'center', gap: 6,
      }}>
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
          <circle cx="5" cy="5" r="4" stroke="currentColor" strokeWidth="1"/>
          <path d="M5 4v3M5 3v.5" stroke="currentColor" strokeWidth="1" strokeLinecap="round"/>
        </svg>
        {sources.length} source{sources.length !== 1 ? 's' : ''} retrieved
      </div>

      {/* Source items */}
      {sources.map((src, i) => {
        const isHighScore = src.score >= 0.82
        return (
          <a
            key={i}
            href={src.url}
            target="_blank"
            rel="noreferrer"
            style={{
              display: 'flex', gap: 10, padding: '10px 14px',
              borderTop: '1px solid var(--border)',
              textDecoration: 'none',
              transition: 'background 0.12s',
              cursor: 'pointer',
            }}
            onMouseEnter={e => e.currentTarget.style.background = 'var(--surface2)'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
          >
            {/* Source number badge */}
            <div style={{
              fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--accent)',
              background: 'var(--tag-bg)', width: 20, height: 20,
              borderRadius: 4, display: 'flex', alignItems: 'center',
              justifyContent: 'center', flexShrink: 0, marginTop: 1,
            }}>
              {i + 1}
            </div>

            {/* Content */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{
                fontSize: 13, fontWeight: 500, color: 'var(--accent2)',
                marginBottom: 2, whiteSpace: 'nowrap',
                overflow: 'hidden', textOverflow: 'ellipsis',
              }}>
                {src.title}
              </div>
              <div style={{
                fontSize: 12, color: 'var(--muted2)', lineHeight: 1.5,
              }}>
                {src.text.slice(0, 160)}…
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                <span style={{
                  fontFamily: 'var(--mono)', fontSize: 10, padding: '1px 7px',
                  borderRadius: 20, background: 'var(--surface3)',
                  color: isHighScore ? 'var(--success)' : 'var(--warning)',
                  border: `1px solid ${isHighScore ? 'rgba(52,211,153,0.2)' : 'rgba(251,191,36,0.2)'}`,
                }}>
                  score {src.score}
                </span>
              </div>
            </div>
          </a>
        )
      })}
    </div>
  )
}
