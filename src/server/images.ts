import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { del, put } from "@vercel/blob";
import sharp from "sharp";
import { bad, unavailable } from "./errors";

/*
 * Upload pipeline: the real type is read from the bytes, the picture is decoded with
 * size limits and re-encoded to WebP. That removes EXIF/GPS data and any hidden payload.
 *   <id>-l.webp  up to 1920px   |   <id>-t.webp  up to 640px
 */
export interface StoredImage {
  url: string;
  thumb_url: string;
  width: number;
  height: number;
  blur: string;
}
export const LOCAL_DIR = join(process.cwd(), ".uploads");
export const blobEnabled = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
export const MAX_BYTES = 4 * 1024 * 1024; // Vercel's default request limit is 4.5 MB; the browser shrinks photos first

sharp.cache(false);

async function save(name: string, data: Buffer): Promise<string> {
  if (blobEnabled()) {
    const r = await put(name, data, { access: "public", contentType: "image/webp", addRandomSuffix: false, cacheControlMaxAge: 31_536_000 });
    return r.url;
  }
  if (process.env.VERCEL) throw unavailable("storage_not_configured");
  const file = join(LOCAL_DIR, name);
  await mkdir(join(file, ".."), { recursive: true });
  await writeFile(file, data);
  return `/uploads/${name}`;
}

export async function storeImage(bytes: Buffer): Promise<StoredImage> {
  const open = () => sharp(bytes, { limitInputPixels: 60_000_000, failOn: "error" }).rotate();
  let main;
  try {
    const meta = await sharp(bytes, { limitInputPixels: 60_000_000 }).metadata();
    if (!["jpeg", "png", "webp", "gif", "heif"].includes(meta.format ?? "")) throw bad("unsupported_image");
    if (meta.width < 16 || meta.height < 16) throw bad("image_too_small");
    main = await open().resize(1920, 1920, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true });
  } catch (e) {
    if ((e as { status?: number }).status) throw e;
    throw bad("unsupported_image");
  }
  const thumb = await sharp(main.data).resize(640, 640, { fit: "inside", withoutEnlargement: true }).webp({ quality: 72 }).toBuffer();
  const tiny = await sharp(main.data).resize(16, 16, { fit: "inside" }).webp({ quality: 30 }).toBuffer();
  const now = new Date();
  const base = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${randomUUID()}`;
  const [url, thumb_url] = await Promise.all([save(`${base}-l.webp`, main.data), save(`${base}-t.webp`, thumb)]);
  return { url, thumb_url, width: main.info.width, height: main.info.height, blur: `data:image/webp;base64,${tiny.toString("base64")}` };
}

/** Best-effort removal of a picture and its thumbnail. */
export async function deleteImage(url: string | null | undefined) {
  if (!url || !/-[lt]\.webp$/.test(url)) return;
  const both = [url.replace(/-[lt]\.webp$/, "-l.webp"), url.replace(/-[lt]\.webp$/, "-t.webp")];
  try {
    if (url.startsWith("/uploads/") && !url.includes("..")) await Promise.all(both.map((u) => rm(join(LOCAL_DIR, u.slice(9)), { force: true })));
    else if (blobEnabled() && new URL(url).hostname.endsWith(".public.blob.vercel-storage.com")) await del(both);
  } catch (e) {
    console.error("[images] delete failed", (e as Error).message);
  }
}

export async function readForm(req: Request): Promise<{ file: Buffer; fields: Record<string, string> }> {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES + 200_000) throw bad("upload_too_large");
  let fd: FormData;
  try {
    fd = await req.formData();
  } catch {
    throw bad("invalid_multipart");
  }
  const f = fd.get("file");
  if (!f || typeof f === "string") throw bad("file_required");
  if (f.size > MAX_BYTES) throw bad("upload_too_large");
  const fields: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string" && v.length <= 20_000) fields[k] = v.trim();
  return { file: Buffer.from(await f.arrayBuffer()), fields };
}
