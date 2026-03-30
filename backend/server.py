"""
server.py — FastAPI server with session-aware RAG chat.

New vs v1:
  - POST /chat now requires a session_id for conversation memory
  - POST /chat/clear clears memory for a given session
  - GET  /index-stats unchanged
  - GET  /health unchanged
"""

import uuid
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from pinecone import Pinecone

import query
import memory as mem
import config

config.validate()

app = FastAPI(
    title="Enterprise-AI-Assistant API",
    description="Wikipedia-backed RAG chatbot — LangChain memory + LangGraph reasoning",
    version="0.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:3000",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)

pc    = Pinecone(api_key=config.PINECONE_API_KEY)
index = pc.Index(config.PINECONE_INDEX_NAME)


# ── Models ────────────────────────────────────────────────────────────────────

class ChatRequest(BaseModel):
    question:   str = Field(..., min_length=1, max_length=1000)
    session_id: str = Field(default_factory=lambda: str(uuid.uuid4()))

class SourceItem(BaseModel):
    title: str
    url:   str
    text:  str
    score: float

class ChatResponse(BaseModel):
    answer:     str
    sources:    list[SourceItem]
    session_id: str   # echo back so the frontend can persist it

class ClearRequest(BaseModel):
    session_id: str


# ── Routes ────────────────────────────────────────────────────────────────────

@app.post("/chat", response_model=ChatResponse)
def chat(req: ChatRequest):
    """
    Ask a question. Pass the same session_id on every turn to enable
    multi-turn memory. If you omit it, a new session is created automatically.
    """
    try:
        result = query.answer(
            session_id=req.session_id,
            question=req.question,
        )
        return {
            **result,
            "session_id": req.session_id,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/chat/clear")
def clear_chat(req: ClearRequest):
    """Clear conversation memory for a session (e.g. 'New chat' button)."""
    mem.clear_session(req.session_id)
    return {"cleared": req.session_id}


@app.get("/health")
def health():
    return {
        "status":  "ok",
        "version": "0.2.0",
        "model":   config.OPENAI_MODEL,
    }


@app.get("/index-stats")
def index_stats():
    try:
        stats = index.describe_index_stats()
        return {
            "total_vector_count": stats.total_vector_count,
            "dimension":          stats.dimension,
            "index_fullness":     stats.index_fullness,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
