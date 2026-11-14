# syntax=docker/dockerfile:1
#
# Scheduler runtime image — arm64 (Raspberry Pi). Same pattern as the API.
#
# Does NOT build: `dist/apps/scheduler` comes from the quality-gate job on the
# amd64 runner and arrives here as an artifact (docs/stack.md § "Cross-build
# obrazów arm64"). `docker build .` requires a prior `pnpm nx build scheduler`.
#
# Migrations are owned by the migrate image (libs/database/Dockerfile), not here.
#
# --no-optional and the separate `deps` stage keep the Prisma CLI, TypeScript,
# pglite, React and pnpm's store out of the image; see apps/api/Dockerfile for
# the measured numbers.

# region deps — runs on the BUILD platform (native amd64 in CI), never emulated
# Under QEMU, Node itself intermittently died with SIGILL ("qemu: uncaught target
# signal 4") mid-install, failing the images job at random (docs/stack.md §
# "Cross-build obrazów arm64"). So the prod-deps install runs natively and only
# targets arm64 via --os/--cpu/--libc. That is sound only while the tree is
# arch-neutral, which the guard enforces: any native addon fails the build here,
# loudly, instead of shipping an image that crashes on the Pi.
FROM --platform=$BUILDPLATFORM node:24-alpine AS deps
ARG TARGETARCH
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable
WORKDIR /app
COPY dist/apps/scheduler/package.json dist/apps/scheduler/pnpm-lock.yaml ./
RUN case "$TARGETARCH" in amd64) cpu=x64 ;; *) cpu="$TARGETARCH" ;; esac \
    && pnpm install --prod --frozen-lockfile --ignore-scripts --no-optional \
       --os linux --cpu "$cpu" --libc musl \
    && native="$(find node_modules \( -name '*.node' -o -name binding.gyp \) -print)" \
    && if [ -n "$native" ]; then \
         echo "Native addon in prod deps; cross-installed node_modules would break on $TARGETARCH:" >&2; \
         echo "$native" >&2; exit 1; \
       fi
# endregion

# region runner — target platform; COPY only, so nothing executes under emulation
FROM node:24-alpine AS runner
ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY dist/apps/scheduler/package.json ./package.json
COPY dist/apps/scheduler/main.js ./main.js
USER node
EXPOSE 3000
CMD ["node", "main.js"]
# endregion
