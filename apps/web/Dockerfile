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
COPY apps/web/package.json ./apps/web/

# Install dependencies (frozen lockfile)
RUN pnpm install --frozen-lockfile

# Copy source code and shared reference fixtures imported by apps/web/src/app/page.tsx
COPY packages/core ./packages/core
COPY packages/engine ./packages/engine
COPY apps/web ./apps/web
COPY tests/reference/fixtures.json ./tests/reference/fixtures.json

# Optional API base URL for split deployments (empty = same-origin /api via proxy)
ARG NEXT_PUBLIC_API_URL=""
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}

# Build workspace dependencies and standalone Next.js web application
# (Exclude E2E tests that import @chess/server internals not present in the web build context)
RUN rm -rf apps/web/test && \
    pnpm --filter @chess/core build && \
    pnpm --filter @chess/engine build && \
    pnpm --filter @chess/web build

# -------------------------------------------------------------
# Stage 2: Runtime
# -------------------------------------------------------------
FROM node:22-bookworm-slim AS runner

# OCI Standard Labels
LABEL org.opencontainers.image.title="Chess Analysis Web" \
      org.opencontainers.image.description="Next.js Frontend for Chess Analysis Platform" \
      org.opencontainers.image.source="https://github.com/akshat123-ai/chess-analysis" \
      org.opencontainers.image.licenses="GPL-3.0-or-later"

WORKDIR /app

RUN apt-get update && \
    apt-get install -y --no-install-recommends curl && \
    rm -rf /var/lib/apt/lists/*

# Create non-root user
RUN groupadd --system --gid 1001 nodejs && \
    useradd --system --uid 1001 --gid 1001 nextjs

# Copy standalone build and static assets
COPY --from=builder /app/apps/web/public ./apps/web/public
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/static ./apps/web/.next/static

USER nextjs

ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD curl -f http://127.0.0.1:3000/ || exit 1

CMD ["node", "apps/web/server.js"]
