import { createFind } from "@/lib/db";
import { firstError, validateNewFind } from "@/lib/finds";
import { fetchYouTubeTitle } from "@/lib/youtube";

export async function POST(request: Request) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return Response.json(
      { error: "Send the find as JSON." },
      { status: 400 },
    );
  }

  // Quick saves send only a link. For YouTube links, use the video title.
  if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
    const body = raw as Record<string, unknown>;
    const hasTitle =
      typeof body.title === "string" && body.title.trim().length > 0;
    if (!hasTitle && typeof body.url === "string") {
      const videoTitle = await fetchYouTubeTitle(body.url);
      if (videoTitle) raw = { ...body, title: videoTitle };
    }
  }

  const parsed = validateNewFind(raw);
  if (!parsed.ok) {
    return Response.json(
      { error: firstError(parsed.errors), fields: parsed.errors },
      { status: 400 },
    );
  }

  try {
    const find = await createFind(parsed.value);
    return Response.json({ find }, { status: 201 });
  } catch (error) {
    console.error("POST /api/finds failed", error);
    return Response.json(
      {
        error:
          "Could not save the find. Check the database connection and try again.",
      },
      { status: 503 },
    );
  }
}
