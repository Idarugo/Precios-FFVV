#!/bin/zsh
# Publica Precios FFVV en Vercel: vincula el proyecto, carga las claves del .env (sin mostrarlas) y despliega
set -e
cd "$(dirname "$0")"
# Inicia sesión solo si no hay una sesión guardada (abre el navegador)
AUTH="$HOME/Library/Application Support/com.vercel.cli/auth.json"
if [ ! -s "$AUTH" ] || ! grep -q '"token"' "$AUTH"; then
  npx --yes vercel@39.1.1 login
fi
[ -d .vercel ] || npx --yes vercel@39.1.1 link --yes --project precios-ffvv-santamaria
set -a; . ./.env; set +a
for k in SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASS APP_CLAVE; do
  npx --yes vercel@39.1.1 env rm "$k" production --yes >/dev/null 2>&1 || true
  printf '%s' "${(P)k}" | npx --yes vercel@39.1.1 env add "$k" production >/dev/null
  echo "✓ $k cargada"
done
npx --yes vercel@39.1.1 deploy --prod
