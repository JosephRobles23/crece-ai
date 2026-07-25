FROM python:3.11-slim

WORKDIR /app

# Install uv
COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv

# Copy dependency files
COPY pyproject.toml uv.lock ./

# Install dependencies
RUN uv sync --no-dev --no-editable

# Copy application code
COPY app/ ./app/

# Expose port (documentation only; Cloud Run injects $PORT at runtime)
EXPOSE 8080

# Run with uvicorn. Shell form so $PORT expands: Cloud Run sets it (8080 by
# default) and the container must bind to it. Falls back to 8000 for local runs.
CMD ["sh", "-c", "uv run uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
