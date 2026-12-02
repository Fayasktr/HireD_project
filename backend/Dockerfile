# syntax=docker/dockerfile:1.7

FROM node:24-alpine AS builder
WORKDIR /app

# build tools for argon2 and openssl for prisma
RUN apk add --no-cache python3 make g++ openssl

COPY package.json package-lock.json ./
RUN npm ci --prefer-offline --no-audit --fund=false

COPY tsconfig.json tsconfig.build.json ./
COPY prisma ./prisma
COPY scripts/build.mjs ./scripts/build.mjs
COPY src ./src

RUN npm run prisma:generate
RUN npm run build --ignore-scripts

FROM node:24-alpine AS prod-deps
WORKDIR /app

RUN apk add --no-cache python3 make g++ openssl

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --prefer-offline --no-audit --fund=false

COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma

FROM node:24-alpine AS migrator
WORKDIR /app

RUN apk add --no-cache dumb-init openssl

RUN addgroup -g 1001 -S hired && \
    adduser -u 1001 -S hired -G hired && \
    mkdir -p /app/logs && \
    chown -R hired:hired /app

COPY --chown=hired:hired --from=builder /app/node_modules ./node_modules
COPY --chown=hired:hired --from=builder /app/prisma ./prisma
COPY --chown=hired:hired --from=builder /app/package.json ./package.json

USER hired

ENTRYPOINT ["/usr/bin/dumb-init", "--"]
CMD ["npx", "--no-install", "prisma", "migrate", "deploy"]

FROM node:24-alpine AS runner
WORKDIR /app

RUN apk add --no-cache dumb-init openssl

ENV NODE_ENV=production
ENV PORT=3000

RUN addgroup -g 1001 -S hired && \
    adduser -u 1001 -S hired -G hired && \
    mkdir -p /app/logs && \
    chown -R hired:hired /app

COPY --chown=hired:hired --from=prod-deps /app/node_modules ./node_modules
COPY --chown=hired:hired --from=builder /app/dist ./dist
COPY --chown=hired:hired --from=builder /app/prisma ./prisma
COPY --chown=hired:hired --from=builder /app/package.json ./package.json
COPY --chown=hired:hired config ./config

USER hired
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/health || exit 1

ENTRYPOINT ["/usr/bin/dumb-init", "--"]
CMD ["node", "dist/server.js"]
