import { Readable } from "node:stream";

import { localPath, putLocal, usingS3, verifyLocal } from "@/lib/storage";

/**
 * Driver de disco del storage (desarrollo y CI). En producción, con S3, el
 * navegador sube y baja directo del bucket y esta ruta no se usa.
 */

export const dynamic = "force-dynamic";

const MAX_BYTES = 15 * 1024 * 1024;

function params(request: Request) {
  const q = new URL(request.url).searchParams;
  return {
    key: q.get("k") ?? "",
    exp: Number(q.get("e")),
    sig: q.get("s") ?? "",
    type: q.get("t") ?? "",
  };
}

export async function PUT(request: Request) {
  if (usingS3) return new Response("No disponible", { status: 404 });
  const { key, exp, sig, type } = params(request);
  if (!verifyLocal("put", key, exp, sig, type)) return new Response("Firma inválida", { status: 403 });
  if ((request.headers.get("content-type") ?? "") !== type) {
    return new Response("Tipo de archivo distinto al firmado", { status: 400 });
  }
  const body = new Uint8Array(await request.arrayBuffer());
  if (body.byteLength === 0 || body.byteLength > MAX_BYTES) {
    return new Response("Archivo vacío o demasiado grande", { status: 413 });
  }
  await putLocal(key, body);
  return new Response(null, { status: 200 });
}

const TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  ogg: "audio/ogg",
};

export async function GET(request: Request) {
  if (usingS3) return new Response("No disponible", { status: 404 });
  const { key, exp, sig } = params(request);
  if (!verifyLocal("get", key, exp, sig)) return new Response("Firma inválida", { status: 403 });
  const { createReadStream, existsSync } = await import("node:fs");
  const file = localPath(key);
  if (!existsSync(file)) return new Response("No existe", { status: 404 });
  const ext = key.split(".").pop()?.toLowerCase() ?? "";
  const stream = Readable.toWeb(createReadStream(file)) as ReadableStream;
  return new Response(stream, {
    headers: {
      "Content-Type": TYPES[ext] ?? "application/octet-stream",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
