# Mismo esquema que Hermes Crono: Debian slim (binarios de argon2 para glibc),
# build en varias etapas y salida standalone de Next.
FROM node:22-slim AS base
WORKDIR /app

# ---------- deps ----------
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

# ---------- build ----------
FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# NEXT_PUBLIC_* se incrusta en el build: la marca tiene que llegar acá, no en runtime.
ARG NEXT_PUBLIC_BRAND=Invitá
ENV NEXT_PUBLIC_BRAND=$NEXT_PUBLIC_BRAND
# `next build` importa las rutas y src/db corta si no hay DATABASE_URL;
# postgres.js no se conecta hasta la primera consulta, así que alcanza con
# un valor de relleno. El real llega en runtime desde el compose.
RUN DATABASE_URL=postgres://build:build@localhost:5432/build npm run build

# ---------- runtime ----------
FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs nextjs \
  && mkdir -p /data/uploads \
  && chown -R nextjs:nodejs /data/uploads

COPY --from=build --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=build --chown=nextjs:nodejs /app/public ./public
COPY --from=build --chown=nextjs:nodejs /app/drizzle ./drizzle

USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
