# Build: compila TypeScript (include src/scripts -> dist/scripts per migrate/seed/bootstrap)
FROM node:22.16.0-alpine3.21 AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig*.json ./
COPY src ./src
RUN npm run build

# Runtime: solo dipendenze di produzione, utente non-root
FROM node:22.16.0-alpine3.21 AS runtime
ENV NODE_ENV=production
WORKDIR /app

# curl usato per HEALTHCHECK (immagine piccola, già disponibile in alpine)
RUN apk add --no-cache curl \
  && addgroup -S app \
  && adduser -S -G app -H -s /sbin/nologin app

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Artefatti compilati + migrazioni SQL (usate da dist/scripts/migrate.js)
COPY --from=build --chown=app:app /app/dist ./dist
COPY --chown=app:app db ./db

# Directory storage (archivio locale attuale); in prod i media dovrebbero andare su S3 (vedi DEPLOY.md)
RUN mkdir -p /app/storage && chown -R app:app /app

USER app
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8080/api/health || exit 1

# Gestione SIGTERM già implementata in src/server.ts
CMD ["node", "dist/server.js"]
