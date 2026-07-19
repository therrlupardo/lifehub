# syntax=docker/dockerfile:1
#
# One-shot migration runner — arm64 (Raspberry Pi). The compose `migrate` service
# starts it after Postgres is healthy; it applies migrations and exits 0, then
# api/scheduler start (see docker-compose.yml).
#
# Previously this was the `migrator` stage of apps/api/Dockerfile, built FROM the
# api builder — which meant shipping the entire monorepo plus full node_modules
# just to run one command. It now lives with the schema it applies and carries
# only what `prisma migrate deploy` actually needs:
#   - the Prisma CLI (+ its schema engine)
#   - dotenv (imported by prisma.config.ts)
#   - prisma/schema.prisma + prisma/migrations
#   - DATABASE_URL from the container environment
#
# Deliberately npm, not pnpm: this image is standalone and shares nothing with
# the monorepo, so pnpm's workspace/corepack semantics (devEngines ranges,
# onlyBuiltDependencies gating the Prisma postinstall) buy nothing here.
#
# Unlike the api/scheduler runtimes — which reach Postgres through the pg driver
# adapter and ship no engine — the CLI needs the schema engine binary, fetched by
# Prisma's postinstall for linux-arm64. That is exactly why this install must run
# under the target architecture and cannot be lifted to the amd64 builder.
#
# prisma.config.ts loads a dev-only ../../.env that is absent here; harmless, the
# datasource URL falls through to process.env.DATABASE_URL.

FROM node:24-alpine AS runner
WORKDIR /app

# Keep pinned in step with the root package.json. --omit=optional drops the
# @prisma/client peer chain (Prisma Studio, TypeScript, pglite, React) that the
# CLI does not need to apply migrations; the cache clean reclaims npm's download
# cache from the same layer.
RUN npm install --no-package-lock --omit=optional prisma@7.8.0 dotenv@17.4.2 \
    && npm cache clean --force

# cwd is /app, so the config's relative paths (prisma/schema.prisma,
# prisma/migrations) resolve against this layout.
COPY libs/database/prisma ./prisma
COPY libs/database/prisma.config.ts ./prisma.config.ts

CMD ["npx", "prisma", "migrate", "deploy"]
