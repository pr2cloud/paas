# 1. Aşama: Monorepo bağımlılıkları ve derleme (Builder)
FROM node:22-bookworm-slim AS builder
WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json tsconfig.base.json ./
COPY packages ./packages
COPY apps/api ./apps/api

RUN pnpm install --frozen-lockfile
RUN pnpm --filter api build

# Yalnızca api için gereken üretim bağımlılıklarını izole dizine çıkar
RUN pnpm --filter api --prod --legacy deploy /pruned

# 2. Aşama: Hafif Üretim Çalışma Zamanı (Runner)
FROM node:22-bookworm-slim AS runner
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends wget && \
    rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV PORT=3000

COPY --from=builder --chown=node:node /pruned/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/apps/api/dist ./dist
COPY --from=builder --chown=node:node /pruned/package.json ./package.json

USER node
EXPOSE 3000

CMD ["node", "dist/main.js"]