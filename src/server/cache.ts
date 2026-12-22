import "server-only";
import { revalidateTag, unstable_cache } from "next/cache";

export const PUBLIC_TAG = "public";
/** Caches a public read in the Vercel Data Cache; cleared at once by `invalidatePublic()`. */
export function cached<T>(key: string, fn: () => Promise<T>, seconds = 600): Promise<T> {
  return unstable_cache(fn, ["v1", key], { tags: [PUBLIC_TAG], revalidate: seconds })();
}
/** Call after every write that changes something visitors can see. */
export function invalidatePublic() {
  revalidateTag(PUBLIC_TAG, { expire: 0 });
}
