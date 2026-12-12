# Plataforma de invitaciones

App self-service para vender invitaciones web: la persona crea su cuenta,
arma la invitación en el builder, la ve, paga con Mercado Pago y la publica.
Después maneja invitados, confirmaciones y las fotos en vivo de la fiesta.

La plantilla de la invitación es el `index.html` de la raíz del repo (la
misma que se ve en GitHub Pages). `npm run sync:template` la copia a
`src/invitation/template.generated.ts`; la app le inyecta `window.INV` con
los datos de cada invitación.

## Stack

El mismo que Hermes Crono, para desplegarlo igual y en el mismo server:
Next.js 16 (App Router), Auth.js (Google + email/contraseña), Drizzle con
Postgres 16, S3 con URLs firmadas, Mercado Pago Checkout Pro, Vitest y
Playwright.

## Desarrollo

```bash
cp .env.example .env.local      # completar AUTH_SECRET; PAYMENTS_FAKE=1 para pagar de prueba
npm install
npm run db:up                   # Postgres en 127.0.0.1:5434
npm run db:migrate
npm run dev                     # http://localhost:3002
```

Sin S3 las fotos van a `UPLOADS_DIR`. Sin Mercado Pago y con
`PAYMENTS_FAKE=1`, el pago lleva a `/pago-prueba/{id}`.

## Pruebas

`npm test` (unitarias), `npm run typecheck` y `npm run e2e` (recorrido
completo en Chromium contra la app levantada; deja capturas en
`e2e-shots/`). GitHub Actions corre todo en cada push a la rama
`plataforma` y sube las capturas como artefacto.

## Producción

Lightsail compartido con runclub y Hermes Crono. Caddy de runclub atiende el
80/443 y llega a la app por la red `runclub_default` (alias
`invitaciones-app`). Postgres propio en `127.0.0.1:5434`.

```bash
DOMAIN=midominio.com BRAND="Mi marca" bash scripts/deploy.sh
```

Antes del primer deploy, en el server: `/opt/invitaciones/.env` a partir de
`.env.example` (con `POSTGRES_PASSWORD`, `AUTH_SECRET`, `AUTH_URL`, Google,
Mercado Pago y S3), el DNS del dominio apuntando a 18.229.111.164 y el
dominio agregado al CORS del bucket.

## Mapa

| Ruta | Qué es |
|---|---|
| `/` | Landing con demo y precios |
| `/panel` | Invitaciones de la cuenta |
| `/panel/{id}/editar` | Builder (la plantilla en un iframe que guarda sola) |
| `/panel/{id}/pagar` | Base y extras |
| `/panel/{id}/invitados` | Links por grupo, respuestas, planilla, libro de firmas |
| `/panel/{id}/fotos` | QR, pantalla, moderación y descarga |
| `/i/{slug}` | La invitación (`?g=` link de cada grupo) |
| `/f/{token}` | Cámara de los invitados |
| `/pantalla/{token}` | Pantalla del salón |
