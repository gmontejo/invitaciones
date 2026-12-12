import { createHmac, timingSafeEqual } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";

import {
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

/**
 * Archivos de las invitaciones: fotos del builder, música y las fotos que
 * suben los invitados. Nada es público: el navegador sube y baja con URLs
 * firmadas que vencen.
 *
 * Dos drivers con la misma interfaz:
 *  - S3 (producción), en el bucket de Hermes Crono o en uno propio, bajo
 *    S3_PREFIX.
 *  - Disco (desarrollo y CI), en UPLOADS_DIR, con URLs firmadas por la app.
 *
 * Claves:
 *   inv/{invitationId}/media/{slot}-{rand}.{ext}   builder
 *   inv/{invitationId}/fotos/{photoId}.jpg          fotos de invitados
 *   inv/{invitationId}/fotos/{photoId}-t.jpg        miniatura
 */

const bucket = process.env.S3_BUCKET ?? "";
const region = process.env.S3_REGION ?? "sa-east-1";
const prefix = (process.env.S3_PREFIX ?? "invitaciones/").replace(/^\/+/, "");

export const usingS3 = Boolean(
  bucket && process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY,
);

const uploadsDir = path.resolve(process.env.UPLOADS_DIR ?? "./uploads");

const globalForS3 = globalThis as unknown as { invS3?: S3Client };
function s3() {
  // Sin esto el SDK firma las URLs de subida con el CRC32 de un cuerpo vacío
  // y S3 rechaza la foto que sube el navegador.
  globalForS3.invS3 ??= new S3Client({
    region,
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return globalForS3.invS3;
}

export function invitationPrefix(invitationId: string) {
  return `inv/${invitationId}/`;
}
export function mediaKey(invitationId: string, slot: string, rand: string, ext: string) {
  return `${invitationPrefix(invitationId)}media/${slot}-${rand}.${ext}`;
}
export function photoKey(invitationId: string, photoId: string) {
  return `${invitationPrefix(invitationId)}fotos/${photoId}.jpg`;
}
export function photoThumbKey(invitationId: string, photoId: string) {
  return `${invitationPrefix(invitationId)}fotos/${photoId}-t.jpg`;
}

/** Una clave válida no puede salirse de la carpeta de uploads. */
export function isSafeKey(key: string) {
  return /^inv\/[0-9a-f-]{36}\/(media|fotos)\/[\w.-]+$/.test(key) && !key.includes("..");
}

/* ------------------------------------------------------------------ *
 * Firmas del driver de disco
 * ------------------------------------------------------------------ */

function secret() {
  return process.env.AUTH_SECRET || "dev-secret";
}

export function signLocal(op: "put" | "get", key: string, exp: number, type = "") {
  return createHmac("sha256", secret()).update(`${op}\n${key}\n${exp}\n${type}`).digest("base64url");
}

export function verifyLocal(
  op: "put" | "get",
  key: string,
  exp: number,
  sig: string,
  type = "",
): boolean {
  if (!isSafeKey(key) || !Number.isFinite(exp) || exp < Date.now() / 1000) return false;
  const a = Buffer.from(signLocal(op, key, exp, type));
  const b = Buffer.from(sig);
  return a.length === b.length && timingSafeEqual(a, b);
}

function localUrl(op: "put" | "get", key: string, expiresIn: number, type = "") {
  const exp = Math.floor(Date.now() / 1000) + expiresIn;
  const q = new URLSearchParams({ k: key, e: String(exp), s: signLocal(op, key, exp, type) });
  if (type) q.set("t", type);
  return `/api/almacen?${q}`;
}

export function localPath(key: string) {
  return path.join(uploadsDir, key);
}

/* ------------------------------------------------------------------ *
 * Interfaz
 * ------------------------------------------------------------------ */

/** URL para que el navegador suba el archivo directo (PUT). */
export async function presignUpload(key: string, contentType: string, expiresIn = 15 * 60) {
  if (!usingS3) return localUrl("put", key, expiresIn, contentType);
  return getSignedUrl(
    s3(),
    new PutObjectCommand({ Bucket: bucket, Key: prefix + key, ContentType: contentType }),
    { expiresIn },
  );
}

/** URL de lectura que vence. */
export async function presignDownload(key: string, expiresIn = 6 * 60 * 60, filename?: string) {
  if (!usingS3) return localUrl("get", key, expiresIn);
  return getSignedUrl(
    s3(),
    new GetObjectCommand({
      Bucket: bucket,
      Key: prefix + key,
      ...(filename ? { ResponseContentDisposition: `attachment; filename="${filename}"` } : {}),
    }),
    { expiresIn },
  );
}

export async function putLocal(key: string, body: Uint8Array) {
  const file = localPath(key);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, body);
}

/** Tamaño del archivo, o null si no llegó. */
export async function objectSize(key: string): Promise<number | null> {
  if (!usingS3) {
    try {
      return (await stat(localPath(key))).size;
    } catch {
      return null;
    }
  }
  const { HeadObjectCommand } = await import("@aws-sdk/client-s3");
  try {
    const head = await s3().send(new HeadObjectCommand({ Bucket: bucket, Key: prefix + key }));
    return head.ContentLength ?? 0;
  } catch {
    return null;
  }
}

export async function readStream(key: string): Promise<Readable> {
  if (!usingS3) return createReadStream(localPath(key));
  const out = await s3().send(new GetObjectCommand({ Bucket: bucket, Key: prefix + key }));
  return out.Body as Readable;
}

/** Borra todo lo de una invitación. */
export async function deletePrefix(keyPrefix: string) {
  if (!usingS3) {
    await rm(localPath(keyPrefix), { recursive: true, force: true });
    return;
  }
  let token: string | undefined;
  do {
    const list = await s3().send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix + keyPrefix,
        ContinuationToken: token,
      }),
    );
    const objects = (list.Contents ?? []).map((o) => ({ Key: o.Key! }));
    if (objects.length) {
      await s3().send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: objects } }));
    }
    token = list.IsTruncated ? list.NextContinuationToken : undefined;
  } while (token);
}

export async function deleteKeys(keys: string[]) {
  if (keys.length === 0) return;
  if (!usingS3) {
    await Promise.all(keys.map((k) => rm(localPath(k), { force: true })));
    return;
  }
  await s3().send(
    new DeleteObjectsCommand({
      Bucket: bucket,
      Delete: { Objects: keys.map((k) => ({ Key: prefix + k })) },
    }),
  );
}
