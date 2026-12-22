#!/usr/bin/env bash
set -euo pipefail

# Deploy produzione (da eseguire sul VPS nella root del repo).
# Uso: ./scripts/deploy.sh

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [ ! -f .env ]; then
  echo "Errore: .env mancante. Copia .env.example in .env e configurarlo." >&2
  exit 1
fi

DC=(docker compose --env-file .env -f docker-compose.yml)

echo "==> Pull codice"
git pull --ff-only

echo "==> Build immagini"
"${DC[@]}" build

echo "==> Avvio servizi"
"${DC[@]}" up -d

echo "==> Attesa DB healthy"
# aspetta che db sia healthy (max ~60s)
for i in $(seq 1 30); do
  status="$("${DC[@]}" ps --format json db 2>/dev/null | grep -o '"Health":"[^"]*"' | head -1 || true)"
  if echo "$status" | grep -q healthy; then
    echo "   db healthy"
    break
  fi
  echo "   attesa db... ($i/30)"
  sleep 2
done

echo "==> Migrazioni database (node dist/scripts/migrate.js)"
"${DC[@]}" exec -T api node dist/scripts/migrate.js

echo "==> Pulizia immagini inutilizzate"
docker image prune -f

echo "==> Controllo salute"
"${DC[@]}" ps
echo
# Healthcheck interno (non dipende da DNS/certificato pubblico)
"${DC[@]}" exec -T api curl -fsS http://127.0.0.1:8080/api/health || {
  echo "ATTENZIONE: healthcheck API non riuscito (controlla i log: docker compose logs -f api caddy db)" >&2
  exit 1
}

echo "==> Deploy completato"
