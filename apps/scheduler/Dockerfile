# syntax=docker/dockerfile:1
#
# Scheduler image — same Nx build/prune pattern as the API. Build context is the
# repo root (see docker-compose.yml); .dockerignore trims it.
#
# `nx build scheduler` runs database:prisma-generate + database:build via the
# project graph and, through webpack's generatePackageJson, emits a
# self-contained dist/apps/scheduler (main.js + pruned package.json +
# pnpm-lock.yaml). Migrations are owned by the API's migrator stage, not here.

# ---- base: pinned Node + pnpm via corepack ----
FROM node:24-alpine AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable
WORKDIR /app

# ---- builder: install everything and produce the pruned dist ----
FROM base AS builder
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm exec nx build scheduler

# ---- runner: minimal runtime image ----
FROM base AS runner
ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0
COPY --from=builder /app/dist/apps/scheduler/package.json /app/dist/apps/scheduler/pnpm-lock.yaml ./
RUN pnpm install --prod --frozen-lockfile --ignore-scripts
COPY --from=builder /app/dist/apps/scheduler/main.js ./main.js
USER node
EXPOSE 3000
CMD ["node", "main.js"]
