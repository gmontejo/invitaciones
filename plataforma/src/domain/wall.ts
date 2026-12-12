/**
 * Qué foto muestra la pantalla del salón.
 *
 * Primero las que nunca se mostraron, de la más vieja a la más nueva, así
 * cada foto que sube un invitado aparece en orden de llegada. Cuando ya se
 * mostraron todas, al azar, evitando las últimas que pasaron para que no se
 * repita la misma enseguida, hasta que llegue una nueva.
 */

export type WallCandidate = {
  id: string;
  shownCount: number;
  createdAt: Date;
};

/** Cuántas de las últimas mostradas evitar al elegir al azar. */
export function recentWindow(total: number) {
  return Math.max(0, Math.min(12, Math.floor(total / 2)));
}

export function pickNext<T extends WallCandidate>(
  photos: readonly T[],
  recent: readonly string[],
  random: () => number = Math.random,
): T | null {
  if (photos.length === 0) return null;

  const unshown = photos.filter((p) => p.shownCount === 0);
  if (unshown.length > 0) {
    return unshown.reduce((a, b) => (b.createdAt.getTime() < a.createdAt.getTime() ? b : a));
  }

  const avoid = new Set(recent.slice(-recentWindow(photos.length)));
  const pool = photos.filter((p) => !avoid.has(p.id));
  const from = pool.length > 0 ? pool : photos;
  const index = Math.min(from.length - 1, Math.floor(random() * from.length));
  return from[index]!;
}
