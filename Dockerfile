# ==============================================================================
# Neo AI Autonomous Trading Terminal — Production Container Image
# Copyright (c) 2026 Chris Karis. Proprietary Closed-Source License.
# ==============================================================================

FROM python:3.11-slim AS base

# System dependencies for PyTorch CPU, networking & build tools
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    curl \
    git \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy requirement files first for layer caching
COPY webui/requirements.txt /app/webui/requirements.txt
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r /app/webui/requirements.txt

# Copy source repository
COPY . /app

ENV PYTHONPATH=/app
ENV PORT=7070
ENV HOST=0.0.0.0
ENV PYTHONUNBUFFERED=1

EXPOSE 7070

HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD curl -f http://localhost:7070/api/model-status || exit 1

WORKDIR /app/webui
CMD ["python", "run.py"]
