# syntax=docker/dockerfile:1.7
# Backend Elysia (Bun). Build a partir da RAIZ do monorepo:
#   docker build -f apps/server/Dockerfile -t jogos-server .
ARG BUN_VERSION=1

FROM oven/bun:${BUN_VERSION}-alpine
WORKDIR /app
ENV NODE_ENV=production

# 1) Manifests do workspace (cache de dependências independente do código)
COPY package.json bunfig.toml bun.lock* ./
COPY packages/shared/package.json packages/shared/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
RUN --mount=type=cache,target=/root/.bun/install/cache \
    if [ -f bun.lock ]; then bun install --frozen-lockfile --production; \
    else echo "⚠ bun.lock ausente — rode 'bun install' e versione o lockfile" && bun install --production; fi

# 2) Código (shared é consumido como TypeScript direto pelo Bun — sem build)
COPY packages/shared packages/shared
COPY apps/server apps/server

# Os arquivos do host podem vir com modo 600 (dono root); o processo roda como bun.
RUN chmod -R a+rX /app/apps/server /app/packages && \
    mkdir -p /data && chown -R bun:bun /app/apps/server /app/packages /data
USER bun

ENV PORT=3000 \
    DATABASE_PATH=/data/jogos.sqlite
VOLUME ["/data"]
EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1

WORKDIR /app/apps/server
CMD ["bun", "src/index.ts"]
