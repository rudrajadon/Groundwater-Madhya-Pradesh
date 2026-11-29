import os

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

DATABASE_URL = os.environ.get("DATABASE_URL", "postgresql://user:pass@localhost:5432/groundwater")

# MEMORY OPTIMIZATION: Limit connection pool to reduce memory footprint
# Default pool_size=5, max_overflow=10 = 15 connections × ~10MB each = 150MB
# With 512MB RAM limit, we need aggressive limits
engine = create_engine(
    DATABASE_URL, 
    pool_pre_ping=True,
    pool_size=2,           # Keep max 2 persistent connections (down from 5)
    max_overflow=3,        # Allow max 3 overflow connections (down from 10)
    pool_recycle=3600,     # Recycle connections after 1 hour
    pool_timeout=30        # Timeout after 30 seconds waiting for connection
)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
