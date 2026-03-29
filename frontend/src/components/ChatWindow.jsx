import { useState, useRef, useEffect } from 'react'
import CitationPanel from './CitationPanel.jsx'

const API = '/api'

const SUGGESTIONS = [
  'What is retrieval-augmented generation?',
  'How does FastAPI handle async requests?',
  'What are vector databases used for?',
  'How does Pinecone store embeddings?',
]

const GRAPH_STEPS = ['retrieve', 'evaluate', 'generate', 'respond']

function ThinkingBubble({ step }) {
  return (
    <div style={{
      padding: '12px 18px', background: 'var(--surface2)',
      border: '1px solid var(--border)',
      borderRadius: '4px 12px 12px 12px',
      display: 'flex', flexDirection: 'column', gap: 8,
      width: 'fit-content',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ display: 'flex', gap: 4 }}>
          {[0, 1, 2].map(i => (
            <div key={i} style={{
              width: 5, height: 5, borderRadius: '50%', background: 'var(--accent)',
              animation: `blink 1.2s ${i * 0.2}s infinite`,
            }} />
          ))}
        </div>
        <span style={{ fontSize: 12, color: 'var(--muted)', fontFamily: 'var(--mono)' }}>
          {step || 'thinking'}
        </span>
      </div>
      {/* LangGraph step indicators */}
      <div style={{ display: 'flex', gap: 6 }}>
        {GRAPH_STEPS.map((s, i) => {
          const currentIdx = GRAPH_STEPS.indexOf(step)
          const done    = i < currentIdx
          const active  = s === step
          return (
            <div key={s} style={{
              fontSize: 10, fontFamily: 'var(--mono)', padding: '2px 8px',
              borderRadius: 20, border: '1px solid',
              borderColor: active ? 'var(--accent)' : done ? 'var(--success)' : 'var(--border)',
              color: active ? 'var(--accent2)' : done ? 'var(--success)' : 'var(--muted)',
              background: active ? 'var(--tag-bg)' : 'transparent',
              transition: 'all 0.2s',
            }}>
              {done ? '✓ ' : ''}{s}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Avatar({ role }) {
  return (
    <div style={{
      width: 32, height: 32, borderRadius: 8, flexShrink: 0,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: 12, fontFamily: 'var(--mono)', fontWeight: 500,
      background: role === 'assistant' ? 'var(--accent)' : 'var(--surface3)',
      color: role === 'assistant' ? '#fff' : 'var(--muted2)',
      border: role === 'user' ? '1px solid var(--border)' : 'none',
    }}>
      {role === 'assistant' ? 'ai' : 'you'}
    </div>
  )
}

function Message({ msg }) {
  const isUser = msg.role === 'user'
  return (
    <div style={{
      display: 'flex', gap: 14, flexDirection: isUser ? 'row-reverse' : 'row',
      animation: 'fadeUp 0.3s ease',
    }}>
      <Avatar role={msg.role} />
      <div style={{
        maxWidth: 640, display: 'flex', flexDirection: 'column', gap: 8,
        alignItems: isUser ? 'flex-end' : 'flex-start',
      }}>
        <div style={{
          padding: '14px 18px',
          borderRadius: isUser ? '12px 4px 12px 12px' : '4px 12px 12px 12px',
          lineHeight: 1.7, fontSize: 14,
          background: isUser ? 'var(--accent)' : 'var(--surface2)',
          color: isUser ? '#fff' : 'var(--text)',
          border: isUser ? 'none' : '1px solid var(--border)',
        }}
          dangerouslySetInnerHTML={{ __html: msg.content }}
        />
        {msg.sources && msg.sources.length > 0 && (
          <CitationPanel sources={msg.sources} />
        )}
        {/* Show "refused" tag when no sources returned */}
        {msg.sources && msg.sources.length === 0 && msg.role === 'assistant' && (
          <div style={{
            fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--muted)',
            padding: '2px 8px', borderRadius: 20,
            border: '1px solid var(--border)', width: 'fit-content',
          }}>
            no sources — graph routed to refuse
          </div>
        )}
      </div>
    </div>
  )
}

export default function ChatWindow() {
  const [messages,  setMessages]  = useState([])
  const [input,     setInput]     = useState('')
  const [loading,   setLoading]   = useState(false)
  const [graphStep, setGraphStep] = useState(null)
  const [error,     setError]     = useState(null)
  const [sessionId, setSessionId] = useState(null)   // persisted across turns
  const bottomRef   = useRef(null)
  const textareaRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  function autoResize(el) {
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, 120) + 'px'
  }

  function newChat() {
    if (sessionId) {
      fetch(`${API}/chat/clear`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: sessionId }),
      }).catch(() => {})
    }
    setMessages([])
    setSessionId(null)
    setError(null)
  }

  async function sendMessage(text) {
    const question = (text ?? input).trim()
    if (!question || loading) return

    setInput('')
    setError(null)
    if (textareaRef.current) textareaRef.current.style.height = 'auto'

    setMessages(prev => [...prev, { role: 'user', content: question }])
    setLoading(true)

    // Animate through graph steps
    const steps = ['retrieve', 'evaluate', 'generate', 'respond']
    let stepIdx = 0
    setGraphStep(steps[0])
    const stepTimer = setInterval(() => {
      stepIdx = Math.min(stepIdx + 1, steps.length - 1)
      setGraphStep(steps[stepIdx])
    }, 600)

    try {
      const res = await fetch(`${API}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          // Send existing session_id if we have one; backend creates a new one if null
          ...(sessionId ? { session_id: sessionId } : {}),
        }),
      })

      clearInterval(stepTimer)
      setGraphStep(null)

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.detail || 'Request failed')
      }

      const data = await res.json()

      // Persist the session_id returned by the backend for all future turns
      if (!sessionId) setSessionId(data.session_id)

      // Format inline citation numbers as styled badges
      const formattedAnswer = data.answer.replace(
        /\[(\d+)\]/g,
        '<span style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:4px;background:var(--tag-bg);color:var(--accent2);font-family:var(--mono);font-size:10px;border:1px solid rgba(79,142,247,0.25);vertical-align:middle;margin:0 1px">$1</span>'
      )

      setMessages(prev => [...prev, {
        role:    'assistant',
        content: formattedAnswer,
        sources: data.sources,
      }])
    } catch (err) {
      clearInterval(stepTimer)
      setGraphStep(null)
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const showEmpty = messages.length === 0 && !loading

  return (
    <main style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* Top bar */}
      <div style={{
        height: 56, borderBottom: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 24px', flexShrink: 0, background: 'var(--surface)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontFamily: 'var(--display)', fontSize: 14, fontWeight: 600, color: 'var(--muted2)' }}>
            General assistant
          </span>
          {sessionId && (
            <span style={{
              fontSize: 10, fontFamily: 'var(--mono)', color: 'var(--muted)',
              background: 'var(--surface3)', padding: '2px 8px', borderRadius: 20,
              border: '1px solid var(--border)',
            }}>
              session active
            </span>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button onClick={newChat} style={{
            fontSize: 12, fontFamily: 'var(--mono)', color: 'var(--muted)',
            background: 'none', border: '1px solid var(--border)',
            borderRadius: 8, padding: '4px 12px', cursor: 'pointer',
            transition: 'all 0.15s',
          }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.color = 'var(--text)' }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--muted)' }}
          >
            new chat
          </button>
          <span style={{
            fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--accent)',
            background: 'var(--tag-bg)', padding: '4px 10px', borderRadius: 20,
            border: '1px solid rgba(79,142,247,0.2)',
          }}>
            claude-3-5-sonnet
          </span>
        </div>
      </div>

      {/* Messages */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '32px 24px' }}>
        {showEmpty && (
          <div style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center',
            justifyContent: 'center', height: '100%', gap: 12, paddingBottom: 80,
          }}>
            <div style={{
              width: 48, height: 48, borderRadius: 14,
              background: 'var(--surface2)', border: '1px solid var(--border)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
                <path d="M11 2L13.5 8.5H20L14.5 12.5L16.5 19L11 15L5.5 19L7.5 12.5L2 8.5H8.5L11 2Z"
                  stroke="var(--accent)" strokeWidth="1.5" strokeLinejoin="round"/>
              </svg>
            </div>
            <div style={{ fontFamily: 'var(--display)', fontSize: 20, fontWeight: 600 }}>
              Ask your knowledge base
            </div>
            <div style={{ fontSize: 13, color: 'var(--muted)', maxWidth: 340, textAlign: 'center', lineHeight: 1.6 }}>
              Multi-turn memory enabled. Follow-up questions remember context from earlier in the chat.
            </div>
            {/* LangGraph badge */}
            <div style={{
              display: 'flex', gap: 6, marginTop: 4,
            }}>
              {GRAPH_STEPS.map(s => (
                <div key={s} style={{
                  fontSize: 11, fontFamily: 'var(--mono)', padding: '3px 10px',
                  borderRadius: 20, border: '1px solid var(--border)',
                  color: 'var(--muted)',
                }}>
                  {s}
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8, width: '100%', maxWidth: 420 }}>
              {SUGGESTIONS.map(s => (
                <button key={s} onClick={() => sendMessage(s)} style={{
                  padding: '10px 16px', border: '1px solid var(--border)',
                  borderRadius: 10, fontSize: 13, color: 'var(--muted2)',
                  cursor: 'pointer', background: 'var(--surface)', textAlign: 'left',
                  transition: 'all 0.15s',
                }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.color = 'var(--text)'; e.currentTarget.style.background = 'var(--tag-bg)' }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--muted2)'; e.currentTarget.style.background = 'var(--surface)' }}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {messages.map((msg, i) => <Message key={i} msg={msg} />)}
          {loading && (
            <div style={{ display: 'flex', gap: 14, animation: 'fadeUp 0.3s ease' }}>
              <Avatar role="assistant" />
              <ThinkingBubble step={graphStep} />
            </div>
          )}
          {error && (
            <div style={{
              padding: '12px 16px', borderRadius: 8, fontSize: 13,
              background: 'rgba(226,75,74,0.1)', border: '1px solid rgba(226,75,74,0.3)',
              color: '#f87171',
            }}>
              Error: {error}. Is the backend running on port 8000?
            </div>
          )}
        </div>
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div style={{
        padding: '16px 24px 20px', borderTop: '1px solid var(--border)',
        background: 'var(--surface)', flexShrink: 0,
      }}>
        <div style={{
          display: 'flex', gap: 10, alignItems: 'flex-end',
          background: 'var(--surface2)', border: '1px solid var(--border)',
          borderRadius: 12, padding: '10px 12px', transition: 'border-color 0.15s',
        }}>
          <textarea
            ref={textareaRef}
            value={input}
            onChange={e => { setInput(e.target.value); autoResize(e.target) }}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() } }}
            placeholder="Ask a question… follow-up questions remember context"
            rows={1}
            style={{
              flex: 1, background: 'none', border: 'none', outline: 'none',
              color: 'var(--text)', fontFamily: 'var(--sans)', fontSize: 14,
              resize: 'none', maxHeight: 120, lineHeight: 1.5,
            }}
          />
          <button
            onClick={() => sendMessage()}
            disabled={loading || !input.trim()}
            style={{
              width: 34, height: 34, borderRadius: 8,
              background: 'var(--accent)', border: 'none', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexShrink: 0,
              opacity: (loading || !input.trim()) ? 0.35 : 1,
              transition: 'opacity 0.15s',
            }}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M7 1v12M1 7l6-6 6 6" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
        </div>
        <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 8, fontFamily: 'var(--mono)' }}>
          ↵ send &nbsp;·&nbsp; shift+↵ newline &nbsp;·&nbsp; memory: last {6 / 2} turns
        </div>
      </div>
    </main>
  )
}
