import { randomBytes } from "node:crypto";

import { clsx, type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

/** Token para URLs: sin caracteres que se confundan al dictarlo. */
export function randomToken(length = 22) {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) out += alphabet[bytes[i]! % alphabet.length];
  return out;
}

/** URL absoluta de la app (sin barra final). */
export function appUrl(path = "") {
  const base = (process.env.AUTH_URL ?? "http://localhost:3002").replace(/\/$/, "");
  return `${base}${path}`;
}

/** Solo rutas internas como destino: evita redirects abiertos. */
export function safeNext(next: unknown, fallback = "/panel") {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//")
    ? next
    : fallback;
}

export function formatPesos(cents: number) {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(Math.round(cents / 100));
}
