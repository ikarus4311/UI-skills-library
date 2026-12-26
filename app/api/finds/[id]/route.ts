import { deleteFind, updateFind } from "@/lib/db";
import { firstError, isUuid, validateFindPatch } from "@/lib/finds";

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteParams) {
  const { id } = await context.params;
  if (!isUuid(id)) {
    return Response.json(
      { error: "That find does not exist. Refresh the page and try again." },
      { status: 404 },
    );
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return Response.json(
      { error: "Send the changes as JSON." },
      { status: 400 },
    );
  }

  const parsed = validateFindPatch(raw);
  if (!parsed.ok) {
    return Response.json(
      { error: firstError(parsed.errors), fields: parsed.errors },
      { status: 400 },
    );
  }

  try {
    const find = await updateFind(id, parsed.value);
    if (!find) {
      return Response.json(
        { error: "That find no longer exists. Refresh the page." },
        { status: 404 },
      );
    }
    return Response.json({ find });
  } catch (error) {
    console.error("PATCH /api/finds/[id] failed", error);
    return Response.json(
      {
        error:
          "Could not save the changes. Check the database connection and try again.",
      },
      { status: 503 },
    );
  }
}

export async function DELETE(_request: Request, context: RouteParams) {
  const { id } = await context.params;
  if (!isUuid(id)) {
    return Response.json(
      { error: "That find does not exist. Refresh the page and try again." },
      { status: 404 },
    );
  }

  try {
    const removed = await deleteFind(id);
    if (!removed) {
      return Response.json(
        { error: "That find no longer exists. Refresh the page." },
        { status: 404 },
      );
    }
    return Response.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/finds/[id] failed", error);
    return Response.json(
      {
        error:
          "Could not delete the find. Check the database connection and try again.",
      },
      { status: 503 },
    );
  }
}
