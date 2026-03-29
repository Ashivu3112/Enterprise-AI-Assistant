import os
from dotenv import load_dotenv

load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), "..", ".env"))

PINECONE_API_KEY    = os.getenv("PINECONE_API_KEY")
PINECONE_INDEX_NAME = os.getenv("PINECONE_INDEX_NAME", "Enterprise-AI-Assistant")
OPENAI_API_KEY      = os.getenv("OPENAI_API_KEY")
ANTHROPIC_API_KEY   = os.getenv("ANTHROPIC_API_KEY")

# Embedding
EMBED_MODEL      = "text-embedding-3-small"
EMBED_DIMENSIONS = 1536

# Claude
CLAUDE_MODEL = "claude-3-5-sonnet-20241022"

# OpenAI
OPENAI_MODEL = "gpt-4o-mini"

# Chunking
CHUNK_SIZE    = 500
CHUNK_OVERLAP = 50

# Retrieval
TOP_K = 5

# Evaluation — chunks below this score are considered insufficient
MIN_RELEVANCE_SCORE = 0.75

# Memory — how many past conversation turns to include in the prompt
MEMORY_WINDOW = 6  # last 3 user + 3 assistant messages


def validate():
    missing = [k for k, v in {
        "PINECONE_API_KEY":  PINECONE_API_KEY,
        "OPENAI_API_KEY":    OPENAI_API_KEY,
        #"ANTHROPIC_API_KEY": ANTHROPIC_API_KEY,
    }.items() if not v]
    if missing:
        raise EnvironmentError(f"Missing required env vars: {', '.join(missing)}")
