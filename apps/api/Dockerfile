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
# The single RUN below is the only step that executes under arm64 emulation:
# ~12 pure-JS packages. Prisma 7 runs through the pg driver adapter, so there is
# no native query engine to ship and --ignore-scripts skips the engine download.

FROM node:24-alpine AS runner
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0
RUN corepack enable
WORKDIR /app

# Prod-only deps from the self-contained lockfile the build emitted.
COPY dist/apps/api/package.json dist/apps/api/pnpm-lock.yaml ./
RUN pnpm install --prod --frozen-lockfile --ignore-scripts

COPY dist/apps/api/main.js ./main.js
USER node
EXPOSE 3000
CMD ["node", "main.js"]
