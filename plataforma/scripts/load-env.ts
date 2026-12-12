import { config } from "dotenv";

/**
 * Next.js carga `.env.local` solo, pero los scripts de consola (drizzle-kit,
 * seed, tests) corren fuera de Next. Se respeta la misma precedencia que usa
 * Next: lo que ya está en el entorno gana, después `.env.local`, después `.env`.
 */
config({ path: ".env.local" });
config({ path: ".env" });

export function requireEnv(name: string) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Falta ${name}. Copiá .env.example a .env.local y completalo.`);
  }
  return value;
}
