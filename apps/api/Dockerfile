# syntax=docker/dockerfile:1
#
# NestJS API image. Build context is the repo root (see docker-compose.yml) so
# the whole Nx monorepo is available to the builder; .dockerignore trims it.
#
# Stages:
#   builder  — full install + `nx build api`. The build's project graph also runs
#              database:prisma-generate + database:build, and webpack's
#              generatePackageJson emits a self-contained dist/apps/api
#              (main.js with the bundled generated Prisma client + a pruned
#              package.json + pnpm-lock.yaml).
#   migrator — one-shot `prisma migrate deploy`; used by the compose `migrate`
#              service, then exits. Reuses builder (it has the Prisma CLI + schema).
#   runner   — minimal runtime: prod-only deps from the pruned lockfile + main.js.
#
# Prisma 7 runs through the pg driver adapter (PrismaService), so there is no
# native query engine to ship — the runner needs no engine binaries.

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
RUN pnpm exec nx build api

# ---- migrator: apply migrations then exit (compose one-shot) ----
FROM builder AS migrator
WORKDIR /app/libs/database
# DATABASE_URL comes from the container environment (see compose). The dev-only
# .env that prisma.config.ts tries to load is absent here, which is harmless.
CMD ["pnpm", "exec", "prisma", "migrate", "deploy"]

# ---- runner: minimal runtime image ----
FROM base AS runner
ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0
# Install only production deps from the self-contained lockfile the build emitted.
# --ignore-scripts skips the @prisma/engines download: the driver adapter needs
# no engine binary at runtime.
COPY --from=builder /app/dist/apps/api/package.json /app/dist/apps/api/pnpm-lock.yaml ./
RUN pnpm install --prod --frozen-lockfile --ignore-scripts
COPY --from=builder /app/dist/apps/api/main.js ./main.js
USER node
EXPOSE 3000
CMD ["node", "main.js"]
