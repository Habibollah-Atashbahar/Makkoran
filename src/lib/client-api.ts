"use client";
// Browser-side API helper: same-origin requests, cookie session, JSON errors.

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function handle<T>(res: Response): Promise<T> {
  const text = await res.text();
  let data: { error?: string; message?: string } & Record<string, unknown> = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: "error", message: res.status === 413 ? "upload_too_large" : "error" };
  }
  if (!res.ok) throw new ApiError(res.status, data.error ?? "error", data.message ?? "error");
  return data as T;
}

export async function api<T = unknown>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    credentials: "same-origin",
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return handle<T>(res);
}

/**
 * Vercel limits a request to about 4.5 MB, so large photos are scaled down in the browser first.
 * This also makes uploads much faster on mobile internet.
 */
async function shrink(file: File): Promise<Blob> {
  if (file.size < 1_500_000 && file.type !== "image/heic") return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    for (const q of [0.88, 0.75, 0.6]) {
      const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", q));
      if (b && b.size < 3_800_000) return b;
    }
  } catch {
    // the browser cannot decode it: let the server decide
  }
  return file;
}

export async function upload<T = unknown>(path: string, file: File, fields: Record<string, string | number | undefined | null> = {}): Promise<T> {
  const fd = new FormData();
  fd.append("file", await shrink(file), "photo");
  for (const [k, v] of Object.entries(fields)) {
    if (v !== undefined && v !== null && v !== "") fd.append(k, String(v));
  }
  const res = await fetch(path, { method: "POST", body: fd, credentials: "same-origin" });
  return handle<T>(res);
}
