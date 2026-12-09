# syntax=docker/dockerfile:1
#
# One-shot quiz migration runner — arm64 (Raspberry Pi). The compose
# `quiz-migrate` service starts it after Postgres is healthy; it applies the quiz
# migrations into the `quiz` schema as the `quiz` role and exits 0, then quiz-api
# starts (see docker-compose.yml).
#
# Same recipe as libs/database/Dockerfile (read it for the why): the Prisma CLI +
# dotenv installed natively on the build platform for the target arch, and an
# arm64 stage that only COPYs. QUIZ_DATABASE_URL comes from the container
# environment; prisma.config.ts loads a dev-only ../../.env that is absent here.

# region deps — runs on the BUILD platform, never emulated
FROM --platform=$BUILDPLATFORM node:24-alpine AS deps
ARG TARGETARCH
WORKDIR /app

# Keep pinned in step with the root package.json.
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
         echo "Native addon in quiz-migrate deps; cross-installed node_modules would break on $TARGETARCH:" >&2; \
         echo "$native" >&2; exit 1; \
       fi
# endregion

# region runner — target platform; COPY only, so nothing executes under emulation
FROM node:24-alpine AS runner
WORKDIR /app
COPY --from=deps /app ./

COPY libs/quiz-database/prisma ./prisma
COPY libs/quiz-database/prisma.config.ts ./prisma.config.ts

CMD ["npx", "prisma", "migrate", "deploy"]
# endregion
