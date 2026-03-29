"""
ingest.py — Fetch Wikipedia pages → chunk → embed → upsert to Pinecone

Usage:
    python ingest.py                        # Ingest default pages
    python ingest.py "Python (programming language)" "FastAPI"
"""

import sys
import hashlib
import time
import wikipediaapi
from openai import OpenAI
from pinecone import Pinecone
from langchain_text_splitters import RecursiveCharacterTextSplitter
import config

config.validate()

openai_client = OpenAI(api_key=config.OPENAI_API_KEY)
pc            = Pinecone(api_key=config.PINECONE_API_KEY)
index         = pc.Index(config.PINECONE_INDEX_NAME)
wiki          = wikipediaapi.Wikipedia(
                    language="en",
                    user_agent="enterprise-ai-assistant/1.0 (local dev)"
                )
splitter      = RecursiveCharacterTextSplitter(
                    chunk_size=config.CHUNK_SIZE,
                    chunk_overlap=config.CHUNK_OVERLAP
                )

DEFAULT_PAGES = [
    "Python (programming language)",
    "FastAPI",
    "Retrieval-augmented generation",
    "Vector database",
    "LangChain",
    "Pinecone (vector database)",
]


def fetch_page(title: str) -> dict | None:
    """Fetch a Wikipedia page and return title, url, and full text."""
    page = wiki.page(title)
    if not page.exists():
        print(f"  [SKIP] Page not found: '{title}'")
        return None
    return {
        "title": page.title,
        "url":   page.fullurl,
        "text":  page.text,
    }


def embed_batch(texts: list[str]) -> list[list[float]]:
    """Embed a batch of texts using OpenAI."""
    response = openai_client.embeddings.create(
        input=texts,
        model=config.EMBED_MODEL,
    )
    return [r.embedding for r in response.data]


def ingest_page(title: str) -> int:
    """Ingest a single Wikipedia page. Returns number of vectors upserted."""
    print(f"\n[→] Ingesting: {title}")
    page = fetch_page(title)
    if not page:
        return 0

    chunks = splitter.split_text(page["text"])
    print(f"    {len(chunks)} chunks created")

    vectors = []
    batch_size = 50

    for i in range(0, len(chunks), batch_size):
        batch_texts = chunks[i : i + batch_size]
        embeddings  = embed_batch(batch_texts)

        for j, (chunk_text, embedding) in enumerate(zip(batch_texts, embeddings)):
            chunk_id = hashlib.md5(f"{title}-{i + j}".encode()).hexdigest()
            vectors.append({
                "id":     chunk_id,
                "values": embedding,
                "metadata": {
                    "title":       page["title"],
                    "url":         page["url"],
                    "text":        chunk_text,
                    "chunk_index": i + j,
                },
            })

        # Small delay to avoid rate limits
        if i + batch_size < len(chunks):
            time.sleep(0.5)

    index.upsert(vectors=vectors)
    print(f"    [✓] Upserted {len(vectors)} vectors")
    return len(vectors)


def ingest_pages(titles: list[str]):
    print(f"\nStarting ingestion of {len(titles)} page(s)...\n{'─' * 50}")
    total = 0
    for title in titles:
        total += ingest_page(title)
    print(f"\n{'─' * 50}")
    print(f"Done. Total vectors upserted: {total}")


if __name__ == "__main__":
    pages = sys.argv[1:] if len(sys.argv) > 1 else DEFAULT_PAGES
    ingest_pages(pages)
