import { useState, useEffect } from 'react'
import Sidebar from './components/Sidebar.jsx'
import ChatWindow from './components/ChatWindow.jsx'

const TOPICS = [
  'Python (programming language)',
  'FastAPI',
  'Retrieval-augmented generation',
  'Vector database',
  'LangChain',
  'Pinecone (vector database)',
]

export default function App() {
  const [indexStats, setIndexStats] = useState(null)

  useEffect(() => {
    fetch('/api/index-stats')
      .then(r => r.json())
      .then(setIndexStats)
      .catch(() => setIndexStats(null))
  }, [])

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      <Sidebar topics={TOPICS} indexStats={indexStats} />
      <ChatWindow />
    </div>
  )
}
