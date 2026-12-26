import { neon } from "@neondatabase/serverless";
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

import { isFindCategory, type Find, type FindInput, type FindPatch } from "./finds";
import { STARTER_FINDS } from "./starter-finds";

export type DatabaseMode = "neon" | "local" | "missing";

export class MissingDatabaseError extends Error {
  constructor() {
    super("DATABASE_URL is not configured.");
    this.name = "MissingDatabaseError";
  }
}

function databaseUrl(): string | undefined {
  return process.env.DATABASE_URL?.trim() || undefined;
}

/**
 * Neon is always used when DATABASE_URL exists. Without it, local
 * `next dev` uses a private JSON file so the app can run offline.
 * Vercel deployments never use the local file.
 */
export function getDatabaseMode(): DatabaseMode {
  if (databaseUrl()) return "neon";
  if (process.env.NODE_ENV === "development" && !process.env.VERCEL) {
    return "local";
  }
  return "missing";
}

type SqlClient = ReturnType<typeof neon>;

let sqlClient: SqlClient | null = null;
let sqlClientUrl: string | null = null;

function getSql(): SqlClient {
  const url = databaseUrl();
  if (!url) throw new MissingDatabaseError();
  if (!sqlClient || sqlClientUrl !== url) {
    sqlClient = neon(url);
    sqlClientUrl = url;
  }
  return sqlClient;
}

let schemaPromise: Promise<void> | null = null;

async function ensureSchema(): Promise<void> {
  if (!schemaPromise) {
    const sql = getSql();
    schemaPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS finds (
          id uuid PRIMARY KEY,
          url text NOT NULL,
          title text NOT NULL,
          note text NOT NULL DEFAULT '',
          type text NOT NULL CHECK (type IN ('skill', 'short', 'reference', 'tool')),
          category text NOT NULL DEFAULT 'other' CHECK (category IN ('hero', 'theme', 'components', 'animation', 'effects', 'inspiration', 'other')),
          status text NOT NULL CHECK (status IN ('to-try', 'trying', 'tried')),
          tags jsonb NOT NULL DEFAULT '[]'::jsonb,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now()
        )
      `;
      // Older tables were created before categories existed.
      await sql`
        ALTER TABLE finds
        ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'other'
      `;
      await sql`
        CREATE INDEX IF NOT EXISTS finds_created_at_idx
        ON finds (created_at DESC)
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS library_meta (
          key text PRIMARY KEY,
          value text NOT NULL
        )
      `;
    })().catch((error: unknown) => {
      schemaPromise = null;
      throw error;
    });
  }

  await schemaPromise;
}

const STARTER_SEED_KEY = "starter-finds-v1";
const CATEGORY_BACKFILL_KEY = "starter-categories-v1";
const STARTER_SEED_TIME = Date.UTC(2026, 11, 26, 12, 0, 0);

function starterTimestamp(index: number): string {
  return new Date(STARTER_SEED_TIME - index * 60_000).toISOString();
}

/** Inserts the starter shelf once per database, skipping any URL already saved. */
async function seedNeonIfNeeded(): Promise<void> {
  const sql = getSql();
  const seeded = asRows(await sql`
    SELECT value FROM library_meta WHERE key = ${STARTER_SEED_KEY}
  `);
  if (seeded.length > 0) return;

  for (const [index, find] of STARTER_FINDS.entries()) {
    const createdAt = starterTimestamp(index);
    await sql`
      INSERT INTO finds (
        id, url, title, note, type, category, status, tags, created_at, updated_at
      )
      SELECT
        ${find.id}::uuid,
        ${find.url}::text,
        ${find.title}::text,
        ${find.note}::text,
        ${find.type}::text,
        ${find.category}::text,
        ${find.status}::text,
        ${JSON.stringify(find.tags)}::jsonb,
        ${createdAt}::timestamptz,
        ${createdAt}::timestamptz
      WHERE NOT EXISTS (SELECT 1 FROM finds WHERE url = ${find.url}::text)
    `;
  }

  await sql`
    INSERT INTO library_meta (key, value)
    VALUES (${STARTER_SEED_KEY}, ${new Date().toISOString()})
    ON CONFLICT (key) DO NOTHING
  `;
}

/**
 * Gives starter finds their category once, for shelves seeded before
 * categories existed. Finds that already have a category other than
 * "other" are left alone.
 */
async function backfillNeonCategoriesIfNeeded(): Promise<void> {
  const sql = getSql();
  const done = asRows(await sql`
    SELECT value FROM library_meta WHERE key = ${CATEGORY_BACKFILL_KEY}
  `);
  if (done.length > 0) return;

  for (const find of STARTER_FINDS) {
    if (find.category === "other") continue;
    await sql`
      UPDATE finds
      SET category = ${find.category}::text
      WHERE url = ${find.url}::text AND category = 'other'
    `;
  }

  await sql`
    INSERT INTO library_meta (key, value)
    VALUES (${CATEGORY_BACKFILL_KEY}, ${new Date().toISOString()})
    ON CONFLICT (key) DO NOTHING
  `;
}

function parseTags(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((tag): tag is string => typeof tag === "string");
  }
  if (typeof value === "string") {
    try {
      const parsed: unknown = JSON.parse(value);
      if (Array.isArray(parsed)) {
        return parsed.filter((tag): tag is string => typeof tag === "string");
      }
    } catch {
      return [];
    }
  }
  return [];
}

function toIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) return new Date(parsed).toISOString();
  }
  return new Date(0).toISOString();
}

function mapRow(row: Record<string, unknown>): Find {
  return {
    id: String(row.id),
    url: String(row.url),
    title: String(row.title),
    note: typeof row.note === "string" ? row.note : "",
    type: row.type as Find["type"],
    category: isFindCategory(row.category) ? row.category : "other",
    status: row.status as Find["status"],
    tags: parseTags(row.tags),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

const starterCategoryByUrl = new Map(
  STARTER_FINDS.map((find) => [find.url, find.category] as const),
);

/** Old local preview files have no category yet. Use the starter one. */
function normalizeLocalFind(find: Find): Find {
  if (isFindCategory(find.category)) return find;
  return {
    ...find,
    category: starterCategoryByUrl.get(find.url) ?? "other",
  };
}

function asRows(result: unknown): Record<string, unknown>[] {
  return Array.isArray(result)
    ? (result as Record<string, unknown>[])
    : [];
}

function localStorePath(): string {
  return path.join(process.cwd(), ".data", "finds.local.json");
}

async function readLocal(): Promise<Find[]> {
  try {
    const raw = await fs.readFile(localStorePath(), "utf8");
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? (parsed as Find[]).map(normalizeLocalFind)
      : [];
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: string }).code === "ENOENT"
    ) {
      return [];
    }
    throw error;
  }
}

let localWriteQueue: Promise<void> = Promise.resolve();

function writeLocal(finds: Find[]): Promise<void> {
  const task = localWriteQueue.then(async () => {
    const file = localStorePath();
    await fs.mkdir(path.dirname(file), { recursive: true });
    const temporary = `${file}.${process.pid}.tmp`;
    await fs.writeFile(temporary, JSON.stringify(finds, null, 2), "utf8");
    await fs.rename(temporary, file);
  });
  localWriteQueue = task.catch(() => undefined);
  return task;
}

function newestFirst(a: Find, b: Find): number {
  return Date.parse(b.createdAt) - Date.parse(a.createdAt);
}

/** Creates the local preview file with the starter shelf on first run only. */
async function seedLocalIfNeeded(): Promise<void> {
  try {
    await fs.access(localStorePath());
    return;
  } catch (error) {
    if (
      typeof error !== "object" ||
      error === null ||
      !("code" in error) ||
      (error as { code?: string }).code !== "ENOENT"
    ) {
      throw error;
    }
  }

  const finds: Find[] = STARTER_FINDS.map((find, index) => {
    const createdAt = starterTimestamp(index);
    return {
      ...find,
      tags: [...find.tags],
      createdAt,
      updatedAt: createdAt,
    };
  });
  await writeLocal(finds);
}

export async function listFinds(): Promise<Find[]> {
  const mode = getDatabaseMode();

  if (mode === "local") {
    await seedLocalIfNeeded();
    return (await readLocal()).sort(newestFirst);
  }
  if (mode === "missing") throw new MissingDatabaseError();

  await ensureSchema();
  await seedNeonIfNeeded();
  await backfillNeonCategoriesIfNeeded();
  const sql = getSql();
  const rows = asRows(await sql`
    SELECT id, url, title, note, type, category, status, tags, created_at, updated_at
    FROM finds
    ORDER BY created_at DESC
  `);
  return rows.map(mapRow);
}

export async function createFind(input: FindInput): Promise<Find> {
  const mode = getDatabaseMode();
  const now = new Date().toISOString();
  const find: Find = {
    id: randomUUID(),
    ...input,
    createdAt: now,
    updatedAt: now,
  };

  if (mode === "local") {
    const finds = await readLocal();
    await writeLocal([find, ...finds]);
    return find;
  }
  if (mode === "missing") throw new MissingDatabaseError();

  await ensureSchema();
  const sql = getSql();
  const rows = asRows(await sql`
    INSERT INTO finds (
      id, url, title, note, type, category, status, tags, created_at, updated_at
    )
    VALUES (
      ${find.id},
      ${find.url},
      ${find.title},
      ${find.note},
      ${find.type},
      ${find.category},
      ${find.status},
      ${JSON.stringify(find.tags)}::jsonb,
      ${find.createdAt},
      ${find.updatedAt}
    )
    RETURNING id, url, title, note, type, category, status, tags, created_at, updated_at
  `);
  return mapRow(rows[0]);
}

export async function updateFind(
  id: string,
  patch: FindPatch,
): Promise<Find | null> {
  const mode = getDatabaseMode();

  if (mode === "local") {
    const finds = await readLocal();
    const index = finds.findIndex((find) => find.id === id);
    if (index === -1) return null;
    const updated: Find = {
      ...finds[index],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    finds[index] = updated;
    await writeLocal(finds);
    return updated;
  }
  if (mode === "missing") throw new MissingDatabaseError();

  await ensureSchema();
  const sql = getSql();
  const existingRows = asRows(await sql`
    SELECT id, url, title, note, type, category, status, tags, created_at, updated_at
    FROM finds
    WHERE id = ${id}
  `);
  if (!existingRows[0]) return null;

  const current = mapRow(existingRows[0]);
  const next: Find = {
    ...current,
    ...patch,
    updatedAt: new Date().toISOString(),
  };

  const rows = asRows(await sql`
    UPDATE finds
    SET
      url = ${next.url},
      title = ${next.title},
      note = ${next.note},
      type = ${next.type},
      category = ${next.category},
      status = ${next.status},
      tags = ${JSON.stringify(next.tags)}::jsonb,
      updated_at = ${next.updatedAt}
    WHERE id = ${id}
    RETURNING id, url, title, note, type, category, status, tags, created_at, updated_at
  `);
  return rows[0] ? mapRow(rows[0]) : null;
}

export async function deleteFind(id: string): Promise<boolean> {
  const mode = getDatabaseMode();

  if (mode === "local") {
    const finds = await readLocal();
    const next = finds.filter((find) => find.id !== id);
    if (next.length === finds.length) return false;
    await writeLocal(next);
    return true;
  }
  if (mode === "missing") throw new MissingDatabaseError();

  await ensureSchema();
  const sql = getSql();
  const rows = asRows(await sql`
    DELETE FROM finds
    WHERE id = ${id}
    RETURNING id
  `);
  return rows.length > 0;
}
