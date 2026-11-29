# syntax=docker/dockerfile:1
FROM node:24-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends python3 python-is-python3 poppler-utils ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 JITI_FS_CACHE=0 CHECKPOINT_DISABLE=1

FROM base AS build
COPY package.json package-lock.json ./
# postinstall copies MapLibre assets; it must be present for npm ci.
COPY scripts/setup-map.mjs ./scripts/setup-map.mjs
RUN npm ci --no-audit --no-fund
COPY . .
RUN DATABASE_URL=mysql://build:build@127.0.0.1:3306/nemuloker npm run db:generate
# These are build placeholders, not credentials; runtime values come from the host.
RUN DATABASE_URL=mysql://build:build@127.0.0.1:3306/nemuloker \
    BETTER_AUTH_URL=https://build.invalid \
    BETTER_AUTH_SECRET=build-only-placeholder-not-used-at-runtime \
    npm run build

FROM base AS runner
ENV NODE_ENV=production PORT=3000
COPY --from=build --chown=node:node /app/package.json /app/package-lock.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/.next ./.next
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/runtime ./runtime
COPY --from=build --chown=node:node /app/lib ./lib
COPY --from=build --chown=node:node /app/scripts ./scripts
COPY --from=build --chown=node:node /app/prisma ./prisma
COPY --from=build --chown=node:node /app/prisma.config.ts /app/next.config.mjs ./
USER node
EXPOSE 3000
CMD ["npm", "run", "start"]
