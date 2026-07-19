# syntax=docker/dockerfile:1
#
# Web (Angular PWA) runtime image — arm64 (Raspberry Pi). nginx serves the static
# bundle and reverse-proxies /api to the API container (apps/web/nginx.conf).
#
# This image does NOT build. `dist/apps/web` is produced natively on the amd64 CI
# runner by the quality-gate job and arrives here as an artifact; see
# docs/stack.md § "Cross-build obrazów arm64". `docker build .` requires a prior
# `pnpm nx build web`.
#
# PRIMENG_LICENSE is no longer a build arg: gen-web-env.mjs reads it from the
# environment during `nx build web`, which now happens in CI (repo secret) or
# locally (root .env) — not inside this image.
#
# Contains no RUN at all, so it is assembled for arm64 on an amd64 runner with
# zero emulation.

FROM nginx:1.29-alpine AS runner
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY dist/apps/web/browser /usr/share/nginx/html
EXPOSE 80
