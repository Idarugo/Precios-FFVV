#!/bin/zsh
# Publica Precios FFVV en Vercel: vincula el proyecto, carga las claves del .env (sin mostrarlas) y despliega
set -e
cd "$(dirname "$0")"
npx vercel@39.1.1 whoami >/dev/null 2>&1 || npx vercel@39.1.1 login
[ -d .vercel ] || npx vercel@39.1.1 link --yes --project precios-ffvv-santamaria
set -a; . ./.env; set +a
for k in SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASS APP_CLAVE; do
  npx vercel@39.1.1 env rm "$k" production --yes >/dev/null 2>&1 || true
  printf '%s' "${(P)k}" | npx vercel@39.1.1 env add "$k" production >/dev/null
  echo "✓ $k cargada"
done
npx vercel@39.1.1 deploy --prod
