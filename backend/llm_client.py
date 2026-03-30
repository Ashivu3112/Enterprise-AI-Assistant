from openai import OpenAI
from pinecone import Pinecone
from anthropic import Anthropic
import config


# Lazy-initialised clients (imported once per process)
_openai   = OpenAI(api_key=config.OPENAI_API_KEY)
_pinecone = Pinecone(api_key=config.PINECONE_API_KEY).Index(config.PINECONE_INDEX_NAME)
_anthropic = Anthropic(api_key=config.ANTHROPIC_API_KEY)

def get_llm_response(max_tokens: int = 2000, messages: list[dict] = []) -> str:
    """Get response from llm API"""
    client = _openai
    
    response = client.chat.completions.create(
        model=config.OPENAI_MODEL,
        max_tokens=max_tokens,
        messages=messages
    )
    
    return response.choices[0].message.content