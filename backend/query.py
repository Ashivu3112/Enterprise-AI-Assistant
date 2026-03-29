"""
query.py — Thin public interface over the LangGraph pipeline.

Previously this file contained all RAG logic. Now it delegates to graph.py,
keeping server.py's import surface stable.
"""

from graph import run


def answer(session_id: str, question: str) -> dict:
    """
    Run the full LangGraph RAG pipeline for a given session and question.
    Returns {"answer": str, "sources": list[dict]}
    """
    return run(session_id=session_id, question=question)
