#!/usr/bin/env bash
# Deploy de la plataforma de invitaciones al Lightsail, desde la PC.
#
#   DOMAIN=midominio.com bash scripts/deploy.sh
#
# Igual que Hermes Crono: la imagen se construye acá y se sube hecha, las
# migraciones corren por un túnel SSH y el .env de producción vive solo en
# el server (/opt/invitaciones/.env).

set -euo pipefail

: "${DOMAIN:?Definí DOMAIN, por ejemplo DOMAIN=invita.com.ar}"
BRAND="${BRAND:-Invitá}"
HOST="ubuntu@18.229.111.164"
KEY="${HERMES_SSH_KEY:-$HOME/.ssh/hermes-lightsail.pem}"
REMOTE_DIR=/opt/invitaciones
TUNNEL_PORT=15434

ssh_run() { ssh -i "$KEY" -o ConnectTimeout=15 "$HOST" "$@" </dev/null; }

cd "$(dirname "$0")/.."

echo "==> Verificando antes de construir"
node scripts/sync-template.mjs --check
npx tsc --noEmit
npx vitest run --reporter=dot

echo "==> Construyendo la imagen"
docker build --target runner --build-arg NEXT_PUBLIC_BRAND="$BRAND" -t invitaciones-app:latest .

echo "==> Subiendo la imagen"
docker save invitaciones-app:latest | gzip -1 | ssh -i "$KEY" "$HOST" 'gunzip | sudo docker load'

echo "==> Subiendo compose y Caddy"
ssh_run "sudo mkdir -p $REMOTE_DIR && sudo chown ubuntu:ubuntu $REMOTE_DIR"
ssh_run "test -f $REMOTE_DIR/.env" || {
  echo "Falta $REMOTE_DIR/.env en el server. Copiá .env.example, completalo y volvé a correr."
  exit 1
}
scp -q -i "$KEY" deploy/docker-compose.prod.yml "$HOST:$REMOTE_DIR/docker-compose.prod.yml"
sed "s/__DOMAIN__/$DOMAIN/g" deploy/caddy/invitaciones.caddy.template > /tmp/invitaciones.caddy
scp -q -i "$KEY" /tmp/invitaciones.caddy "$HOST:/tmp/invitaciones.caddy"
ssh_run "sudo mv /tmp/invitaciones.caddy /opt/caddy-sites/invitaciones.caddy"

echo "==> Levantando la base"
ssh_run "cd $REMOTE_DIR && sudo docker compose -f docker-compose.prod.yml up -d db"
sleep 5

echo "==> Migraciones"
PW=$(ssh_run "grep ^POSTGRES_PASSWORD= $REMOTE_DIR/.env | cut -d= -f2")
ssh -i "$KEY" -N -o ExitOnForwardFailure=yes -L "$TUNNEL_PORT:127.0.0.1:5434" "$HOST" </dev/null &
TUNNEL_PID=$!
trap 'kill "$TUNNEL_PID" 2>/dev/null || true' EXIT
sleep 3
DATABASE_URL="postgres://invitaciones:$PW@localhost:$TUNNEL_PORT/invitaciones" npx drizzle-kit migrate
unset PW

echo "==> Reiniciando la app"
ssh_run "cd $REMOTE_DIR && sudo docker compose -f docker-compose.prod.yml up -d"

echo "==> Recargando Caddy (sin reiniciar runclub)"
ssh_run "sudo docker exec runclub-web-1 caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile"

echo "==> Chequeo final"
for _ in $(seq 1 30); do
  if curl -fsS "https://$DOMAIN/api/health" >/dev/null 2>&1; then
    echo "OK: https://$DOMAIN responde"
    curl -fsS -o /dev/null -w "hermescrono.com: %{http_code}\n" https://hermescrono.com/ || true
    curl -fsS -o /dev/null -w "konateam.online: %{http_code}\n" https://konateam.online/ || true
    exit 0
  fi
  sleep 2
done
echo "La app no respondió. Logs:  ssh $HOST 'cd $REMOTE_DIR && sudo docker compose -f docker-compose.prod.yml logs --tail 50 app'"
exit 1
