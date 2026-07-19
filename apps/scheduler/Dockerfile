# syntax=docker/dockerfile:1
#
# Scheduler runtime image — arm64 (Raspberry Pi). Same pattern as the API.
#
# Does NOT build: `dist/apps/scheduler` comes from the quality-gate job on the
# amd64 runner and arrives here as an artifact (docs/stack.md § "Cross-build
# obrazów arm64"). `docker build .` requires a prior `pnpm nx build scheduler`.
#
# Migrations are owned by the migrate image (libs/database/Dockerfile), not here.

FROM node:24-alpine AS runner
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0
RUN corepack enable
WORKDIR /app

# --no-optional keeps the Prisma CLI, TypeScript, pglite and React out (they are
# optional peer deps of @prisma/client, which pnpm would otherwise install); the
# rm reclaims pnpm's store, left behind in the layer next to node_modules. See
# apps/api/Dockerfile for the measured numbers.
COPY dist/apps/scheduler/package.json dist/apps/scheduler/pnpm-lock.yaml ./
RUN pnpm install --prod --frozen-lockfile --ignore-scripts --no-optional \
    && rm -rf /root/.cache /pnpm/store

COPY dist/apps/scheduler/main.js ./main.js
USER node
EXPOSE 3000
CMD ["node", "main.js"]
