# syntax=docker/dockerfile:1.7
# Frontend React (Vite) servido por nginx, que também faz proxy de /api (HTTP + WS) para o backend.
# Build a partir da RAIZ do monorepo:
#   docker build -f apps/web/Dockerfile -t jogos-web .
ARG BUN_VERSION=1

# ---------------------------------------------------------------- build
FROM oven/bun:${BUN_VERSION} AS build
WORKDIR /app

COPY package.json bunfig.toml bun.lock* ./
COPY packages/shared/package.json packages/shared/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
RUN --mount=type=cache,target=/root/.bun/install/cache \
    if [ -f bun.lock ]; then bun install --frozen-lockfile; \
    else echo "⚠ bun.lock ausente — rode 'bun install' e versione o lockfile" && bun install; fi

COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/web apps/web

# Variáveis VITE_* são embutidas no bundle em tempo de build
ARG VITE_API_BASE=/api
ARG VITE_TURN_URL=
ARG VITE_TURN_USERNAME=
ARG VITE_TURN_CREDENTIAL=
ENV VITE_API_BASE=$VITE_API_BASE \
    VITE_TURN_URL=$VITE_TURN_URL \
    VITE_TURN_USERNAME=$VITE_TURN_USERNAME \
    VITE_TURN_CREDENTIAL=$VITE_TURN_CREDENTIAL

WORKDIR /app/apps/web
RUN bun --bun run build

# ---------------------------------------------------------------- runtime
FROM nginx:1.27-alpine AS runtime
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
# O worker do nginx roda sem privilégios e precisa ler os arquivos estáticos.
RUN chmod -R a+rX /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=15s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1/healthz >/dev/null || exit 1
