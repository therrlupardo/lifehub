# syntax=docker/dockerfile:1
#
# Quiz API runtime image — arm64 (Raspberry Pi). Same recipe as
# apps/api/Dockerfile (read it for the why): this image does NOT build the app;
# `dist/apps/quiz-api` comes from the amd64 CI quality gate (or a prior
# `pnpm nx build quiz-api`), with main.js, the bundled generated Prisma client
# and a pruned package.json + pnpm-lock.yaml. Prod deps install natively on the
# build platform for the target arch; the arm64 stage only COPYs.

# region deps — runs on the BUILD platform (native amd64 in CI), never emulated
FROM --platform=$BUILDPLATFORM node:24-alpine AS deps
ARG TARGETARCH
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable
WORKDIR /app
COPY dist/apps/quiz-api/package.json dist/apps/quiz-api/pnpm-lock.yaml ./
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
COPY dist/apps/quiz-api/package.json ./package.json
COPY dist/apps/quiz-api/main.js ./main.js
USER node
EXPOSE 3000
CMD ["node", "main.js"]
# endregion
