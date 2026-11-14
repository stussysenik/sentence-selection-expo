# sentence-selection-engine — private verified-computation sidecar (math-engine)
# Build:  docker build -t sentence-selection-engine apps/engine
# Run:    docker run --rm -e ENGINE_TOKEN=... -p 8100:8100 sentence-selection-engine
# No runtime egress by construction: no network tools installed, single process, RO fs via orchestrator.

FROM ghcr.io/astral-sh/uv:0.5.18-python3.12-bookworm-slim

WORKDIR /app

COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

COPY src ./src
ENV PATH="/app/.venv/bin:$PATH" \
    PYTHONPATH=/app/src \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

USER 65534:65534
EXPOSE 8100

CMD ["uvicorn", "engine.serve:app", "--host", "0.0.0.0", "--port", "8100"]
