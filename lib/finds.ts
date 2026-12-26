export const FIND_TYPES = ["skill", "short", "reference", "tool"] as const;
export type FindType = (typeof FIND_TYPES)[number];

export const FIND_STATUSES = ["to-try", "trying", "tried"] as const;
export type FindStatus = (typeof FIND_STATUSES)[number];

export const FIND_CATEGORIES = [
  "hero",
  "theme",
  "components",
  "animation",
  "effects",
  "inspiration",
  "other",
] as const;
export type FindCategory = (typeof FIND_CATEGORIES)[number];

export interface Find {
  id: string;
  url: string;
  title: string;
  note: string;
  type: FindType;
  category: FindCategory;
  status: FindStatus;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface FindInput {
  url: string;
  title: string;
  note: string;
  type: FindType;
  category: FindCategory;
  status: FindStatus;
  tags: string[];
}

export type FindPatch = Partial<FindInput>;

export interface FieldErrors {
  url?: string;
  title?: string;
  note?: string;
  type?: string;
  category?: string;
  status?: string;
  tags?: string;
  form?: string;
}

export const TYPE_META: Record<
  FindType,
  { label: string; chip: string; dot: string }
> = {
  skill: { label: "Skill", chip: "#ced5ff", dot: "#2d3bff" },
  short: { label: "Short", chip: "#ffd2c8", dot: "#ff6047" },
  reference: { label: "Reference", chip: "#e4f6a8", dot: "#a4c62b" },
  tool: { label: "Tool", chip: "#ffe6a3", dot: "#f0a400" },
};

export const CATEGORY_META: Record<
  FindCategory,
  { label: string; chip: string; dot: string }
> = {
  hero: { label: "Hero", chip: "#ffd2c8", dot: "#ff6047" },
  theme: { label: "Themes", chip: "#d9ccff", dot: "#6b47ff" },
  components: { label: "Components", chip: "#ced5ff", dot: "#2d3bff" },
  animation: { label: "Animation", chip: "#ffe6a3", dot: "#f0a400" },
  effects: { label: "Effects", chip: "#c6efe4", dot: "#0f9d7a" },
  inspiration: { label: "Inspiration", chip: "#e4f6a8", dot: "#a4c62b" },
  other: { label: "Other", chip: "#e7e9e2", dot: "#6b6a75" },
};

export const STATUS_META: Record<
  FindStatus,
  { label: string; bg: string; dot: string }
> = {
  "to-try": { label: "To try", bg: "#d8f36a", dot: "#17161d" },
  trying: { label: "Trying out", bg: "#bfd9ff", dot: "#2d3bff" },
  tried: { label: "Tried", bg: "#e7e9e2", dot: "#6b6a75" },
};

export const TYPE_FILTERS: { value: "all" | FindType; label: string }[] = [
  { value: "all", label: "All" },
  { value: "skill", label: "Skills" },
  { value: "short", label: "Shorts" },
  { value: "reference", label: "References" },
  { value: "tool", label: "Tools" },
];

const MONOGRAM_TONES = [
  { bg: "#bdd9ff", fg: "#17161d" },
  { bg: "#ffc9bd", fg: "#17161d" },
  { bg: "#d8f36a", fg: "#17161d" },
  { bg: "#d9ccff", fg: "#17161d" },
  { bg: "#ffe27a", fg: "#17161d" },
];

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

export function isFindType(value: unknown): value is FindType {
  return (
    typeof value === "string" &&
    (FIND_TYPES as readonly string[]).includes(value)
  );
}

export function isFindStatus(value: unknown): value is FindStatus {
  return (
    typeof value === "string" &&
    (FIND_STATUSES as readonly string[]).includes(value)
  );
}

export function isFindCategory(value: unknown): value is FindCategory {
  return (
    typeof value === "string" &&
    (FIND_CATEGORIES as readonly string[]).includes(value)
  );
}

/**
 * Accepts web links with or without a protocol. Links with an explicit
 * protocol must be http or https, so javascript: and mailto: links fail.
 */
export function parseHttpUrl(raw: unknown): URL | null {
  if (typeof raw !== "string") return null;
  let value = raw.trim();
  if (!value || value.length > 4000) return null;

  const scheme = value.match(/^([a-z][a-z0-9+.-]*):/i);
  if (scheme) {
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) return null;
  } else {
    value = `https://${value}`;
  }

  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname) return null;
    if (!url.hostname.includes(".") && url.hostname !== "localhost") {
      return null;
    }
    return url;
  } catch {
    return null;
  }
}

export function hostOf(rawUrl: string): string {
  const url = parseHttpUrl(rawUrl);
  if (!url) return "link";
  return url.hostname.replace(/^www\./i, "").toLowerCase();
}

export function getYouTubeId(rawUrl: string): string | null {
  const url = parseHttpUrl(rawUrl);
  if (!url) return null;

  const host = url.hostname.replace(/^www\./i, "").replace(/^m\./i, "");
  let candidate: string | null = null;

  if (host === "youtu.be") {
    candidate = url.pathname.split("/").filter(Boolean)[0] ?? null;
  } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    candidate = url.searchParams.get("v");
    if (!candidate) {
      const parts = url.pathname.split("/").filter(Boolean);
      if (
        ["shorts", "embed", "live"].includes(parts[0] ?? "") &&
        parts[1]
      ) {
        candidate = parts[1];
      }
    }
  }

  if (!candidate) return null;
  return /^[a-zA-Z0-9_-]{6,20}$/.test(candidate) ? candidate : null;
}

export function isYouTubeShort(rawUrl: string): boolean {
  const url = parseHttpUrl(rawUrl);
  if (!url) return false;
  const host = url.hostname.replace(/^www\./i, "").replace(/^m\./i, "");
  return (
    (host === "youtube.com" || host === "youtube-nocookie.com") &&
    /^\/shorts\/[a-zA-Z0-9_-]+/i.test(url.pathname)
  );
}

export function youtubeThumbnailUrls(rawUrl: string): string[] {
  const id = getYouTubeId(rawUrl);
  if (!id) return [];
  return [
    `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
    `https://i.ytimg.com/vi/${id}/0.jpg`,
  ];
}

export function suggestTypeFromUrl(rawUrl: string): FindType {
  return isYouTubeShort(rawUrl) ? "short" : "reference";
}

export function suggestTitleFromUrl(rawUrl: string): string {
  if (getYouTubeId(rawUrl)) {
    return isYouTubeShort(rawUrl) ? "YouTube Short" : "YouTube video";
  }
  return hostOf(rawUrl);
}

export function monogramFor(host: string): {
  initials: string;
  bg: string;
  fg: string;
} {
  const clean = host.replace(/^www\./i, "").toLowerCase();
  const isYouTube = clean === "youtu.be" || clean.endsWith("youtube.com");
  const initials = isYouTube ? "YT" : clean.slice(0, 2).toUpperCase() || "UI";

  let hash = 0;
  for (let index = 0; index < clean.length; index += 1) {
    hash = (hash * 31 + clean.charCodeAt(index)) >>> 0;
  }
  const tone = MONOGRAM_TONES[hash % MONOGRAM_TONES.length];

  return { initials, ...tone };
}

export function normalizeTags(raw: unknown): string[] {
  const parts: string[] = [];

  if (typeof raw === "string") {
    parts.push(...raw.split(","));
  } else if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === "string") parts.push(...item.split(","));
    }
  }

  const tags: string[] = [];
  for (const part of parts) {
    const tag = part
      .trim()
      .replace(/^#+/, "")
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 24);

    if (tag && !tags.includes(tag)) tags.push(tag);
    if (tags.length >= 10) break;
  }

  return tags;
}

export function firstError(errors: FieldErrors): string {
  return (
    errors.form ??
    errors.url ??
    errors.title ??
    errors.type ??
    errors.status ??
    errors.tags ??
    errors.note ??
    "Check the form and try again."
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function validateNewFind(
  raw: unknown,
):
  | { ok: true; value: FindInput }
  | { ok: false; errors: FieldErrors } {
  if (!isRecord(raw)) {
    return { ok: false, errors: { form: "Send the find as a JSON object." } };
  }

  const errors: FieldErrors = {};

  const url = parseHttpUrl(raw.url);
  if (!url) {
    errors.url = "Add a valid web link, like https://example.com.";
  }
  const normalizedUrl = url?.toString() ?? "";

  let title = "";
  if (raw.title !== undefined) {
    if (typeof raw.title !== "string") {
      errors.title = "Title must be text.";
    } else {
      title = raw.title.trim();
      if (title.length > 160) {
        errors.title = "Keep the title under 160 characters.";
      }
    }
  }
  if (!title && url) title = suggestTitleFromUrl(normalizedUrl);

  let note = "";
  if (raw.note !== undefined) {
    if (typeof raw.note !== "string") {
      errors.note = "Note must be text.";
    } else {
      note = raw.note.trim();
      if (note.length > 2000) {
        errors.note = "Keep the note under 2,000 characters.";
      }
    }
  }

  const type =
    raw.type === undefined ? suggestTypeFromUrl(normalizedUrl) : raw.type;
  if (!isFindType(type)) {
    errors.type = "Choose Skill, Short, Reference or Tool.";
  }

  const category = raw.category === undefined ? "other" : raw.category;
  if (!isFindCategory(category)) {
    errors.category = "Choose a category.";
  }

  const status = raw.status === undefined ? "to-try" : raw.status;
  if (!isFindStatus(status)) {
    errors.status = "Choose To try, Trying out or Tried.";
  }

  if (
    raw.tags !== undefined &&
    typeof raw.tags !== "string" &&
    !Array.isArray(raw.tags)
  ) {
    errors.tags = "Tags must be a list of words.";
  }
  const tags = raw.tags === undefined ? [] : normalizeTags(raw.tags);

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      url: normalizedUrl,
      title,
      note,
      type: type as FindType,
      category: category as FindCategory,
      status: status as FindStatus,
      tags,
    },
  };
}

export function validateFindPatch(
  raw: unknown,
):
  | { ok: true; value: FindPatch }
  | { ok: false; errors: FieldErrors } {
  if (!isRecord(raw)) {
    return {
      ok: false,
      errors: { form: "Send the changes as a JSON object." },
    };
  }

  const errors: FieldErrors = {};
  const patch: FindPatch = {};
  const has = (key: string) =>
    Object.prototype.hasOwnProperty.call(raw, key);

  if (has("url")) {
    const url = parseHttpUrl(raw.url);
    if (!url) {
      errors.url = "Add a valid web link, like https://example.com.";
    } else {
      patch.url = url.toString();
    }
  }

  if (has("title")) {
    if (typeof raw.title !== "string" || !raw.title.trim()) {
      errors.title = "Add a title.";
    } else if (raw.title.trim().length > 160) {
      errors.title = "Keep the title under 160 characters.";
    } else {
      patch.title = raw.title.trim();
    }
  }

  if (has("note")) {
    if (typeof raw.note !== "string") {
      errors.note = "Note must be text.";
    } else if (raw.note.trim().length > 2000) {
      errors.note = "Keep the note under 2,000 characters.";
    } else {
      patch.note = raw.note.trim();
    }
  }

  if (has("type")) {
    if (!isFindType(raw.type)) {
      errors.type = "Choose Skill, Short, Reference or Tool.";
    } else {
      patch.type = raw.type;
    }
  }

  if (has("category")) {
    if (!isFindCategory(raw.category)) {
      errors.category = "Choose a category.";
    } else {
      patch.category = raw.category;
    }
  }

  if (has("status")) {
    if (!isFindStatus(raw.status)) {
      errors.status = "Choose To try, Trying out or Tried.";
    } else {
      patch.status = raw.status;
    }
  }

  if (has("tags")) {
    if (typeof raw.tags !== "string" && !Array.isArray(raw.tags)) {
      errors.tags = "Tags must be a list of words.";
    } else {
      patch.tags = normalizeTags(raw.tags);
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  if (Object.keys(patch).length === 0) {
    return { ok: false, errors: { form: "Send at least one field to update." } };
  }

  return { ok: true, value: patch };
}
