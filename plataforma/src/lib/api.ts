export function jsonError(error: string, status = 400) {
  return Response.json({ error }, { status });
}

/** Lee un JSON con tope de tamaño: una invitación no pesa más que esto. */
export async function readJson<T = unknown>(request: Request, maxBytes = 96 * 1024): Promise<T | null> {
  const text = await request.text();
  if (text.length > maxBytes) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export const str = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
