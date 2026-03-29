"""
graph.py — LangGraph multi-step reasoning graph.

Graph nodes (in order):
  1. retrieve  — embed query, fetch top-K chunks from Pinecone
  2. evaluate  — check if chunks are relevant enough to answer
  3. generate  — build prompt with memory + sources, call Claude  [if relevant]
     refuse    — politely decline                                  [if not relevant]
  4. respond   — return final structured result

State flows through a TypedDict so every node can read/write shared data.
"""

from typing import TypedDict, Literal
from langgraph.graph import StateGraph, END

from openai import OpenAI
from pinecone import Pinecone
from anthropic import Anthropic
from langchain_core.messages import HumanMessage

import config
import memory as mem
from prompts import GENERATION_PROMPT, REFUSAL_PROMPT, format_sources

config.validate()

# Lazy-initialised clients (imported once per process)
_openai   = OpenAI(api_key=config.OPENAI_API_KEY)
_pinecone = Pinecone(api_key=config.PINECONE_API_KEY).Index(config.PINECONE_INDEX_NAME)
_anthropic = Anthropic(api_key=config.ANTHROPIC_API_KEY)


# ── Graph state ───────────────────────────────────────────────────────────────
# This is the state of the graph. It is a dictionary that contains the state of the graph.
# Scheme of the state:
# - session_id: str - the session id
# - question: str - the question asked by the user
# - chunks: list[dict] - the chunks retrieved from Pinecone
# - sufficient: bool - set by evaluate node
# - answer: str - set by generate or refuse node
# - sources: list[dict] - passed through to the caller
class RAGState(TypedDict):
    session_id: str
    question:   str
    chunks:     list[dict]       # retrieved from Pinecone
    sufficient: bool             # set by evaluate node
    answer:     str              # set by generate or refuse node
    sources:    list[dict]       # passed through to the caller


# ── Node 1: retrieve ──────────────────────────────────────────────────────────

def retrieve(state: RAGState) -> RAGState:
    """Embed the question and fetch the top-K most similar chunks from Pinecone."""
    response = _openai.embeddings.create(
        input=[state["question"]],
        model=config.EMBED_MODEL,
    )
    vector  = response.data[0].embedding
    results = _pinecone.query(
        vector=vector,
        top_k=config.TOP_K,
        include_metadata=True,
    )
    chunks = [
        {
            "text":  match.metadata["text"],
            "title": match.metadata["title"],
            "url":   match.metadata["url"],
            "score": round(match.score, 3),
        }
        for match in results.matches
    ]
    return {**state, "chunks": chunks}


# ── Node 2: evaluate ──────────────────────────────────────────────────────────

def evaluate(state: RAGState) -> RAGState:
    """
    Decide whether the retrieved chunks are relevant enough to answer.
    Strategy: at least one chunk must exceed MIN_RELEVANCE_SCORE.
    """
    sufficient = any(
        c["score"] >= config.MIN_RELEVANCE_SCORE
        for c in state["chunks"]
    )
    return {**state, "sufficient": sufficient}


def route_after_evaluate(state: RAGState) -> Literal["generate", "refuse"]:
    """LangGraph conditional edge — routes to generate or refuse based on evaluate."""
    return "generate" if state["sufficient"] else "refuse"


# ── Node 3a: generate ─────────────────────────────────────────────────────────

def generate(state: RAGState) -> RAGState:
    """
    Build the full prompt using:
      - GENERATION_PROMPT template (from prompts.py)
      - Windowed conversation history from LangChain memory
      - Formatted retrieved chunks as the sources block
    Then call Claude and return the answer.
    """
    history  = mem.get_windowed_messages(state["session_id"])
    sources  = format_sources(state["chunks"])

    # Render the LangChain prompt template into concrete messages
    messages = GENERATION_PROMPT.format_messages(
        history=history,
        sources=sources,
        question=state["question"],
    )

    # Convert LangChain message objects → Anthropic API format
    anthropic_messages = _lc_to_anthropic(messages)

    response = _anthropic.messages.create(
        model=config.CLAUDE_MODEL,
        max_tokens=1024,
        messages=anthropic_messages,
    )
    answer = response.content[0].text

    # Persist this turn to memory
    mem.add_turn(state["session_id"], state["question"], answer)

    return {**state, "answer": answer, "sources": state["chunks"]}


# ── Node 3b: refuse ───────────────────────────────────────────────────────────

def refuse(state: RAGState) -> RAGState:
    """
    Called when chunks are below the relevance threshold.
    Uses REFUSAL_PROMPT — Claude still generates a polite, context-aware refusal.
    """
    history  = mem.get_windowed_messages(state["session_id"])

    messages = REFUSAL_PROMPT.format_messages(
        history=history,
        question=state["question"],
    )
    anthropic_messages = _lc_to_anthropic(messages)

    response = _anthropic.messages.create(
        model=config.CLAUDE_MODEL,
        max_tokens=256,
        messages=anthropic_messages,
    )
    answer = response.content[0].text

    # Still record the turn so the refusal is part of conversation context
    mem.add_turn(state["session_id"], state["question"], answer)

    return {**state, "answer": answer, "sources": []}


# ── Node 4: respond ───────────────────────────────────────────────────────────

def respond(state: RAGState) -> RAGState:
    """Pass-through terminal node. State is already complete at this point."""
    return state


# ── Helper: LangChain → Anthropic message format ──────────────────────────────

def _lc_to_anthropic(lc_messages) -> list[dict]:
    """
    Convert a list of LangChain message objects into the dict format
    that the Anthropic SDK expects: [{"role": "...", "content": "..."}]

    SystemMessage  → stripped out and prepended as a system turn
    HumanMessage   → role: user
    AIMessage      → role: assistant
    """
    from langchain_core.messages import SystemMessage, HumanMessage, AIMessage

    anthropic_msgs = []
    for msg in lc_messages:
        if isinstance(msg, SystemMessage):
            # Anthropic handles system via the `system` param, but we embed it
            # as the first user message for simplicity in multi-turn contexts.
            # (For a cleaner approach, extract system separately and pass to
            #  `system=` kwarg — acceptable refactor once you're past prototype.)
            anthropic_msgs.append({"role": "user", "content": msg.content})
            anthropic_msgs.append({"role": "assistant", "content": "Understood."})
        elif isinstance(msg, HumanMessage):
            anthropic_msgs.append({"role": "user", "content": msg.content})
        elif isinstance(msg, AIMessage):
            anthropic_msgs.append({"role": "assistant", "content": msg.content})

    return anthropic_msgs


# ── Build the compiled graph ──────────────────────────────────────────────────

def build_graph():
    g = StateGraph(RAGState)

    g.add_node("retrieve", retrieve)
    g.add_node("evaluate", evaluate)
    g.add_node("generate", generate)
    g.add_node("refuse",   refuse)
    g.add_node("respond",  respond)

    g.set_entry_point("retrieve")
    g.add_edge("retrieve", "evaluate")
    g.add_conditional_edges("evaluate", route_after_evaluate, {
        "generate": "generate",
        "refuse":   "refuse",
    })
    g.add_edge("generate", "respond")
    g.add_edge("refuse",   "respond")
    g.add_edge("respond",  END)

    return g.compile()


# Singleton — compiled once at import time, reused across all requests
rag_graph = build_graph()


# ── Public API ────────────────────────────────────────────────────────────────

def run(session_id: str, question: str) -> dict:
    """
    Entry point called by server.py.
    Returns {"answer": str, "sources": list[dict]}
    """
    initial_state: RAGState = {
        "session_id": session_id,
        "question":   question,
        "chunks":     [],
        "sufficient": False,
        "answer":     "",
        "sources":    [],
    }
    final_state = rag_graph.invoke(initial_state)
    return {
        "answer":  final_state["answer"],
        "sources": final_state["sources"],
    }
