"""
memory.py — Per-session conversation memory using LangChain's in-memory store.

Each chat session gets its own sliding window of messages. The window size is
controlled by MEMORY_WINDOW in config.py. In production you would swap
InMemoryChatMessageHistory for a Redis or DynamoDB-backed store.
"""

from langchain_core.chat_history import InMemoryChatMessageHistory
from langchain_core.messages import HumanMessage, AIMessage
import config

# Global store: session_id → InMemoryChatMessageHistory
_sessions: dict[str, InMemoryChatMessageHistory] = {}


def get_history(session_id: str) -> InMemoryChatMessageHistory:
    """Return (or create) the message history for a session."""
    if session_id not in _sessions:
        _sessions[session_id] = InMemoryChatMessageHistory()
    return _sessions[session_id]


def get_windowed_messages(session_id: str) -> list:
    """
    Return the last MEMORY_WINDOW messages for this session.
    Windowing prevents the prompt from growing unboundedly.
    """
    history = get_history(session_id)
    return history.messages[-config.MEMORY_WINDOW:]


def add_turn(session_id: str, question: str, answer: str):
    """Append a completed Q&A turn to the session history."""
    history = get_history(session_id)
    history.add_message(HumanMessage(content=question))
    history.add_message(AIMessage(content=answer))


def clear_session(session_id: str):
    """Clear history for a session (e.g. 'New chat' button)."""
    if session_id in _sessions:
        del _sessions[session_id]


def list_sessions() -> list[str]:
    """Return all active session IDs (useful for debugging)."""
    return list(_sessions.keys())
