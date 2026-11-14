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
# Prisma's postinstall. The install still runs on the build platform (native amd64
# in CI, never under QEMU, where Node intermittently died with SIGILL):
# PRISMA_CLI_BINARY_TARGETS makes the postinstall fetch the *target's* engine
# instead of the build host's, and the guard fails the build if that binary is
# missing or a native addon sneaks in (docs/stack.md § "Cross-build obrazów arm64").

# prisma.config.ts loads a dev-only ../../.env that is absent here; harmless, the
# datasource URL falls through to process.env.DATABASE_URL.

# region deps — runs on the BUILD platform, never emulated
FROM --platform=$BUILDPLATFORM node:24-alpine AS deps
ARG TARGETARCH
WORKDIR /app

# Keep pinned in step with the root package.json. --omit=optional drops the
# @prisma/client peer chain (Prisma Studio, TypeScript, pglite, React) that the
# CLI does not need to apply migrations; the npm cache stays behind in this stage.
RUN case "$TARGETARCH" in \
      amd64) cpu=x64 engine=linux-musl-openssl-3.0.x ;; \
      arm64) cpu=arm64 engine=linux-musl-arm64-openssl-3.0.x ;; \
      *) echo "Unsupported TARGETARCH: $TARGETARCH" >&2; exit 1 ;; \
    esac \
    && PRISMA_CLI_BINARY_TARGETS="$engine" npm install --no-package-lock --omit=optional \
       --os=linux --cpu="$cpu" --libc=musl prisma@7.8.0 dotenv@17.4.2 \
    && test -x "node_modules/@prisma/engines/schema-engine-$engine" \
    && native="$(find node_modules \( -name '*.node' -o -name binding.gyp \) -print)" \
    && if [ -n "$native" ]; then \
         echo "Native addon in migrate deps; cross-installed node_modules would break on $TARGETARCH:" >&2; \
         echo "$native" >&2; exit 1; \
       fi
# endregion

# region runner — target platform; COPY only, so nothing executes under emulation
FROM node:24-alpine AS runner
WORKDIR /app
COPY --from=deps /app ./

# cwd is /app, so the config's relative paths (prisma/schema.prisma,
# prisma/migrations) resolve against this layout.
COPY libs/database/prisma ./prisma
COPY libs/database/prisma.config.ts ./prisma.config.ts

CMD ["npx", "prisma", "migrate", "deploy"]
# endregion
