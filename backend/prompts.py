"""
prompts.py — All LangChain PromptTemplates for the RAG pipeline.

Centralising prompts here means you can tune them without touching graph logic.
"""

from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder

# ── Generation prompt ─────────────────────────────────────────────────────────
# Used by the `generate` node. Injects:
#   - {history}  : past conversation turns from LangChain memory
#   - {sources}  : numbered retrieved chunks with titles + URLs
#   - {question} : the current user question

GENERATION_PROMPT = ChatPromptTemplate.from_messages([
    (
        "system",
        """You are a helpful assistant that answers questions using ONLY the sources provided below.

Rules:
- Cite every claim with its source number like [1] or [2].
- If multiple sources support a claim, cite all of them: [1][2].
- Do not use any knowledge outside the provided sources.
- Keep your answer clear, concise, and well-structured.

Sources:
{sources}""",
    ),
    MessagesPlaceholder(variable_name="history"),
    ("human", "{question}"),
])


# ── Refusal prompt ────────────────────────────────────────────────────────────
# Used by the `refuse` node when retrieved chunks are below the relevance threshold.

REFUSAL_PROMPT = ChatPromptTemplate.from_messages([
    (
        "system",
        """You are a helpful assistant. The user asked a question but the knowledge base 
did not contain sufficiently relevant information to answer it reliably.

Politely explain that you don't have enough information to answer this specific question,
and suggest they try rephrasing or ask about a topic that is in the knowledge base.
Do not guess or make up an answer.""",
    ),
    MessagesPlaceholder(variable_name="history"),
    ("human", "{question}"),
])


def format_sources(chunks: list[dict]) -> str:
    """
    Format a list of retrieved chunks into a numbered source block
    that gets injected into the GENERATION_PROMPT.
    """
    return "\n\n".join([
        f"[{i + 1}] Title: {c['title']}\nURL: {c['url']}\nRelevance: {c['score']}\n\n{c['text']}"
        for i, c in enumerate(chunks)
    ])
