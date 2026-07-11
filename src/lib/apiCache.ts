import { createClient } from "@/lib/supabase/server";

const DEFAULT_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

/**
 * Wraps an async fetcher with a Postgres-backed cache. On a cache hit
 * (unexpired row), returns the stored value without calling fetcher.
 * On a miss, calls fetcher, stores the result, and returns it.
 *
 * Only successful, non-null/non-empty results are worth caching --
 * caching a transient failure or empty result would lock in bad data
 * for the full TTL, so callers should let genuine errors throw rather
 * than returning null/[] on failure.
 */
export async function withCache<T>(
  cacheKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = DEFAULT_TTL_SECONDS
): Promise<T> {
  const supabase = await createClient();

  const { data: cached } = await supabase
    .from("api_cache")
    .select("response, expires_at")
    .eq("cache_key", cacheKey)
    .maybeSingle();

  if (cached && new Date(cached.expires_at) > new Date()) {
    return cached.response as T;
  }

  const fresh = await fetcher();

  const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();
  const { error: upsertError } = await supabase.from("api_cache").upsert({
    cache_key: cacheKey,
    response: fresh as unknown as Record<string, unknown>,
    expires_at: expiresAt,
  });

  if (upsertError) {
    console.error(`Cache write failed for ${cacheKey}:`, upsertError.message);
    // don't throw -- a cache write failure shouldn't break the page,
    // it just means this request won't benefit from caching
  }

  return fresh;
}
