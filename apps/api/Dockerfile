# syntax=docker/dockerfile:1
#
# NestJS API runtime image — arm64 (Raspberry Pi).
#
# This image does NOT build the app. `dist/apps/api` is produced natively on the
# amd64 CI runner by the quality-gate job (`nx run-many -t build`) and handed to
# this build as an artifact; see docs/stack.md § "Cross-build obrazów arm64".
# Consequence: `docker build .` requires a prior `pnpm nx build api`.
#
# webpack's generatePackageJson emits a self-contained dist/apps/api — main.js
# with the bundled generated Prisma client, plus a pruned package.json and
# pnpm-lock.yaml holding only runtime deps.
#
# Nothing in this image executes under arm64 emulation: the prod-deps install
# (~12 pure-JS packages) runs in the `deps` stage on the build platform and the
# arm64 runner is COPY-only. Prisma 7 runs through the pg driver adapter, so there
# is no native query engine to ship and --ignore-scripts skips the engine download.
#
# Two things keep this image from ballooning to ~1 GB (measured 2026-07-19):
#   --no-optional  `prisma` (the CLI) and `typescript` are *optional* peer deps of
#                  @prisma/client, and pnpm installs optional deps by default —
#                  dragging in Prisma Studio, TypeScript, pglite and React. The
#                  runtime needs none of them: main.js only requires
#                  @prisma/client/runtime/*.
#   separate stage pnpm's content-addressable store (~218 MB of dead weight) stays
#                  in `deps`; only node_modules is copied into the runner.
# Together: 997 MB -> 373 MB on disk, 201 MB -> 86 MB to pull.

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
COPY dist/apps/api/package.json dist/apps/api/pnpm-lock.yaml ./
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
COPY dist/apps/api/package.json ./package.json
COPY dist/apps/api/main.js ./main.js
USER node
EXPOSE 3000
CMD ["node", "main.js"]
# endregion
