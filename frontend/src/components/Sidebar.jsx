const s = {
  sidebar: {
    width: 240, flexShrink: 0, background: 'var(--surface)',
    borderRight: '1px solid var(--border)',
    display: 'flex', flexDirection: 'column', padding: '20px 0',
  },
  logo: {
    padding: '0 20px 24px',
    borderBottom: '1px solid var(--border)',
    marginBottom: 16,
  },
  logoMark: { display: 'flex', alignItems: 'center', gap: 10 },
  logoIcon: {
    width: 30, height: 30, background: 'var(--accent)',
    borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
  },
  logoName: {
    fontFamily: 'var(--display)', fontSize: 15, fontWeight: 700,
    letterSpacing: '-0.3px', color: 'var(--text)',
  },
  logoSub: {
    fontSize: 10, color: 'var(--muted)', marginTop: 1,
    fontFamily: 'var(--mono)', letterSpacing: '0.5px',
  },
  sectionLabel: {
    fontSize: 10, fontFamily: 'var(--mono)', color: 'var(--muted)',
    letterSpacing: '1.2px', textTransform: 'uppercase',
    padding: '0 20px 8px',
  },
  topicList: { padding: '0 10px', flex: 1, overflowY: 'auto' },
  topicItem: (active) => ({
    display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px',
    borderRadius: 8, cursor: 'pointer', fontSize: 13,
    color: active ? 'var(--accent2)' : 'var(--muted2)',
    background: active ? 'var(--tag-bg)' : 'transparent',
    transition: 'background 0.15s, color 0.15s',
  }),
  topicDot: (active) => ({
    width: 6, height: 6, borderRadius: '50%', flexShrink: 0,
    background: active ? 'var(--accent)' : 'var(--border)',
  }),
  footer: {
    padding: '16px 20px 0',
    borderTop: '1px solid var(--border)',
    marginTop: 'auto',
  },
  kbStatus: {
    display: 'flex', alignItems: 'center', gap: 8,
    fontSize: 11, color: 'var(--muted)', fontFamily: 'var(--mono)',
  },
  kbDot: {
    width: 6, height: 6, borderRadius: '50%', background: 'var(--success)',
    flexShrink: 0, animation: 'pulse 2s infinite',
  },
}

export default function Sidebar({ topics, indexStats }) {
  return (
    <aside style={s.sidebar}>
      <div style={s.logo}>
        <div style={s.logoMark}>
          <div style={s.logoIcon}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M3 4h10M3 8h7M3 12h4" stroke="#fff" strokeWidth="1.8" strokeLinecap="round"/>
            </svg>
          </div>
          <div>
            <div style={s.logoName}>KnowledgeBot</div>
            <div style={s.logoSub}>RAG · v0.1 prototype</div>
          </div>
        </div>
      </div>

      <div style={s.sectionLabel}>Knowledge base</div>
      <div style={s.topicList}>
        {topics.map((topic, i) => (
          <div key={topic} style={s.topicItem(i === 0)}>
            <div style={s.topicDot(i === 0)} />
            {topic.replace(/ \(.*?\)/, '')}
          </div>
        ))}
      </div>

      <div style={s.footer}>
        <div style={s.kbStatus}>
          <div style={s.kbDot} />
          Pinecone connected
        </div>
        <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 6, fontFamily: 'var(--mono)' }}>
          {indexStats
            ? `${indexStats.total_vector_count.toLocaleString()} vectors indexed`
            : 'Loading stats…'}
        </div>
      </div>
    </aside>
  )
}
