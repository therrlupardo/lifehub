# syntax=docker/dockerfile:1
#
# Quiz host screen runtime image — arm64 (Raspberry Pi). nginx serves the static
# Angular bundle and reverse-proxies /api to the quiz-api container
# (apps/quiz-host/nginx.conf); the tunnel routes quiz.therr.dev here.
#
# This image does NOT build. `dist/apps/quiz-host` is produced natively on the
# amd64 CI runner by the quality-gate job (docs/stack.md § "Cross-build obrazów
# arm64"). `docker build .` requires a prior `pnpm nx build quiz-host`.
# No RUN at all, so it is assembled for arm64 with zero emulation.

FROM nginx:1.29-alpine AS runner
COPY apps/quiz-host/nginx.conf /etc/nginx/conf.d/default.conf
COPY dist/apps/quiz-host/browser /usr/share/nginx/html
EXPOSE 80
