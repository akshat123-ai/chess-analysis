# syntax=docker/dockerfile:1

# -------------------------------------------------------------
# Stage 1: Builder
# -------------------------------------------------------------
FROM node:22-bookworm-slim AS builder

WORKDIR /app

# Install pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

# Copy monorepo configuration and lockfile
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/core/package.json ./packages/core/
COPY packages/engine/package.json ./packages/engine/
COPY apps/server/package.json ./apps/server/

# Install dependencies (frozen lockfile)
RUN pnpm install --frozen-lockfile

# Copy source code
COPY packages/core ./packages/core
COPY packages/engine ./packages/engine
COPY apps/server ./apps/server

# Build all packages
RUN pnpm --filter @chess/core build && \
    pnpm --filter @chess/engine build && \
    pnpm --filter @chess/server build

# Deploy production dependencies for @chess/server
RUN pnpm --filter @chess/server --prod deploy /app/deployed

# -------------------------------------------------------------
# Stage 2: Runtime
# -------------------------------------------------------------
FROM node:22-bookworm-slim AS runner

ARG SF_VERSION=sf_19
ARG SF_LINUX_URL=https://github.com/official-stockfish/Stockfish/releases/download/sf_19/stockfish-linux-x86-64-universal.tar.gz
ARG SF_SHA256=9defc0d4e55d49c65a6d042f3e571a39fcea499ade6dbe741b53b8c65e03611f

# OCI Standard Labels
LABEL org.opencontainers.image.title="Chess Analysis Server" \
      org.opencontainers.image.description="Fastify chess analysis and Stockfish engine orchestrator" \
      org.opencontainers.image.source="https://github.com/akshat123-ai/chess-analysis" \
      org.opencontainers.image.licenses="GPL-3.0-or-later" \
      stockfish.version="Stockfish 19" \
      stockfish.license="GPLv3 (https://github.com/official-stockfish/Stockfish/blob/master/Copying.txt)"

WORKDIR /app

# Install runtime tools: curl, ca-certificates, tar
RUN apt-get update && \
    apt-get install -y --no-install-recommends curl ca-certificates tar && \
    rm -rf /var/lib/apt/lists/*

# Download and verify Stockfish 19 official universal Linux x86-64 binary
RUN curl -fsSL -o /tmp/stockfish.tar.gz "${SF_LINUX_URL}" && \
    echo "${SF_SHA256}  /tmp/stockfish.tar.gz" | sha256sum -c - && \
    mkdir -p /tmp/sf_extracted && \
    tar -xzf /tmp/stockfish.tar.gz -C /tmp/sf_extracted && \
    find /tmp/sf_extracted -type f -name "stockfish*" -exec cp {} /usr/local/bin/stockfish \; && \
    chmod 755 /usr/local/bin/stockfish && \
    rm -rf /tmp/stockfish.tar.gz /tmp/sf_extracted

# Create non-root user and writable cache directory
RUN groupadd --system --gid 1001 nodejs && \
    useradd --system --uid 1001 --gid 1001 appuser && \
    mkdir -p /app/.cache && \
    chown appuser:nodejs /app/.cache

# Copy deployed application from builder stage
COPY --from=builder --chown=appuser:nodejs /app/deployed /app

# Set environment
ENV NODE_ENV=production \
    PORT=3001 \
    HOST=0.0.0.0 \
    STOCKFISH_PATH=/usr/local/bin/stockfish \
    STOCKFISH_NUMA_POLICY=none

EXPOSE 3001

USER appuser

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD curl -f http://127.0.0.1:3001/health || exit 1

CMD ["node", "dist/index.js"]
