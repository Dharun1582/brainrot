import os
from urllib.parse import urlparse, quote_plus, urlunparse
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase

from config import load_env
load_env()

# Ensure asyncpg driver is used, and URL-encode the password (may contain @)
_raw = os.getenv("SUPABASE_POSTGRES_POOLER", "")
if _raw.startswith("postgresql://"):
    _raw = _raw.replace("postgresql://", "postgresql+asyncpg://", 1)
elif _raw.startswith("postgres://"):
    _raw = _raw.replace("postgres://", "postgresql+asyncpg://", 1)

_parsed = urlparse(_raw)
if _parsed.password:
    _safe_netloc = f"{_parsed.username}:{quote_plus(_parsed.password)}@{_parsed.hostname}:{_parsed.port}"
    DATABASE_URL = urlunparse(_parsed._replace(netloc=_safe_netloc))
else:
    DATABASE_URL = _raw

engine = create_async_engine(DATABASE_URL, echo=False)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False
)

class Base(DeclarativeBase):
    pass

async def get_db():
    async with AsyncSessionLocal() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()