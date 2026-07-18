# syntax=docker/dockerfile:1
#
# Web (Angular PWA) image. Build context is the repo root (see docker-compose.yml);
# .dockerignore trims it. Multi-stage: build the static bundle, then serve it with
# nginx which also reverse-proxies /api to the API container.

# ---- builder: produce the static Angular build ----
FROM node:24-alpine AS builder
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable
WORKDIR /app

# PrimeNG (PrimeUI) licence key. Passed as a build arg (compose forwards it from
# the root .env); scripts/gen-web-env.mjs bakes it into the generated environment
# at build time via the generate-env target. Empty = unlicensed banner, app works.
ARG PRIMENG_LICENSE=""
ENV PRIMENG_LICENSE=$PRIMENG_LICENSE

COPY . .
RUN pnpm install --frozen-lockfile
# generate-env runs as a dependsOn of build; production config emits the ngsw
# service worker + manifest + icons.
RUN pnpm exec nx build web

# ---- runner: nginx serving the static build ----
FROM nginx:1.29-alpine AS runner
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist/apps/web/browser /usr/share/nginx/html
EXPOSE 80
