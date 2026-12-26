import { getYouTubeId } from "@/lib/finds";

const MAX_TITLE = 160;

/**
 * Reads the public title of a YouTube video through YouTube's oEmbed
 * endpoint. Returns null when the link is not a YouTube video or when the
 * lookup fails, so callers can fall back to a simple placeholder.
 */
export async function fetchYouTubeTitle(
  rawUrl: string,
): Promise<string | null> {
  const id = getYouTubeId(rawUrl);
  if (!id) return null;

  const watchUrl = `https://www.youtube.com/watch?v=${id}`;
  const endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(
    watchUrl,
  )}&format=json`;

  try {
    const response = await fetch(endpoint, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;

    const data: unknown = await response.json();
    if (typeof data !== "object" || data === null || !("title" in data)) {
      return null;
    }
    const rawTitle = (data as { title?: unknown }).title;
    if (typeof rawTitle !== "string") return null;

    const title = rawTitle.replace(/\s+/g, " ").trim();
    if (!title) return null;
    return title.length > MAX_TITLE
      ? `${title.slice(0, MAX_TITLE - 1).trimEnd()}…`
      : title;
  } catch {
    return null;
  }
}
