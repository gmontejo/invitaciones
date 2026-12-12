import { hash, verify } from "@node-rs/argon2";

/**
 * Único lugar del código que toca el hasheo de contraseñas. Argon2id con los
 * parámetros recomendados por OWASP: 19 MiB de memoria y 2 iteraciones, que en
 * esta instancia tardan ~50 ms — suficiente para frenar fuerza bruta sin
 * comerse la CPU en cada login.
 */
const OPTIONS = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const;

export function hashPassword(plain: string) {
  return hash(plain, OPTIONS);
}

export async function verifyPassword(passwordHash: string, plain: string) {
  try {
    return await verify(passwordHash, plain);
  } catch {
    // Un hash corrupto o de otro algoritmo no debe tirar la request:
    // simplemente no autentica.
    return false;
  }
}
