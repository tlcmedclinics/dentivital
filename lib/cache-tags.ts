import { revalidateTag } from "next/cache";

/** Cache tags for storefront data cached in lib/data.ts. */
export const CACHE_TAGS = {
  products: "products",
  content: "content",
  shipping: "shipping",
} as const;

/**
 * Clears a cached data set right away, so the next page view reads fresh
 * data. Call it from route handlers after a change (never during a page
 * render, where Next.js doesn't allow it).
 */
export function refreshCache(tag: keyof typeof CACHE_TAGS) {
  try {
    revalidateTag(CACHE_TAGS[tag], { expire: 0 });
  } catch (err) {
    console.error("[cache] revalidate failed", err);
  }
}
