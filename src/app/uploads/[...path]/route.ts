import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { LOCAL_DIR, blobEnabled } from "@/server/images";

/** Local development only: on Vercel pictures live in Vercel Blob. */
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  if (process.env.VERCEL || blobEnabled() || !/^\d{4}\/\d{2}\/[0-9a-f-]{36}-[lt]\.webp$/.test(path.join("/"))) return new Response("Not found", { status: 404 });
  try {
    const data = await readFile(/* turbopackIgnore: true */ join(LOCAL_DIR, ...path));
    return new Response(new Uint8Array(data), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
