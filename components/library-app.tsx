"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useSearchParams } from "next/navigation";
import {
  BookmarkPlus,
  Check,
  ChevronDown,
  CircleAlert,
  Plus,
  Search,
  X,
} from "lucide-react";

import { DeleteDialog, FindDialog } from "@/components/dialogs";
import { FindCard } from "@/components/find-card";
import { Logo } from "@/components/logo";
import { SiteBackground } from "@/components/site-background";
import { Button } from "@/components/ui/button";
import {
  CATEGORY_META,
  FIND_CATEGORIES,
  FIND_STATUSES,
  STATUS_META,
  TYPE_FILTERS,
  TYPE_META,
  isFindCategory,
  isFindStatus,
  isFindType,
  parseHttpUrl,
  type Find,
  type FindCategory,
  type FindStatus,
  type FindType,
} from "@/lib/finds";

type SortKey = "newest" | "oldest" | "title";
type ToastKind = "ok" | "error";

type LibraryAppProps = {
  initialFinds: Find[];
  dbMode: "neon" | "local";
};

function shorten(text: string, max = 46): string {
  const clean = text.trim();
  return clean.length > max
    ? `${clean.slice(0, max - 1).trimEnd()}…`
    : clean;
}

function parseTypeParam(value: string | null): "all" | FindType {
  return isFindType(value) ? value : "all";
}

function parseStatusParam(value: string | null): "all" | FindStatus {
  return isFindStatus(value) ? value : "all";
}

function parseCategoryParam(value: string | null): "all" | FindCategory {
  return isFindCategory(value) ? value : "all";
}

function parseSortParam(value: string | null): SortKey {
  return value === "oldest" || value === "title" ? value : "newest";
}

function parseTagParam(value: string | null): string {
  if (!value) return "";
  return value.trim().replace(/^#+/, "").toLowerCase().slice(0, 24);
}

export function LibraryApp({ initialFinds, dbMode }: LibraryAppProps) {
  const searchParams = useSearchParams();

  const [finds, setFinds] = useState<Find[]>(initialFinds);
  const [query, setQuery] = useState(() => searchParams.get("q") ?? "");
  const [typeFilter, setTypeFilter] = useState<"all" | FindType>(() =>
    parseTypeParam(searchParams.get("type")),
  );
  const [statusFilter, setStatusFilter] = useState<"all" | FindStatus>(() =>
    parseStatusParam(searchParams.get("status")),
  );
  const [categoryFilter, setCategoryFilter] = useState<"all" | FindCategory>(() =>
    parseCategoryParam(searchParams.get("cat")),
  );
  const [tagFilter, setTagFilter] = useState(() =>
    parseTagParam(searchParams.get("tag")),
  );
  const [sort, setSort] = useState<SortKey>(() =>
    parseSortParam(searchParams.get("sort")),
  );

  const [editor, setEditor] = useState<{ open: boolean; find: Find | null }>({
    open: false,
    find: null,
  });
  const [deleteTarget, setDeleteTarget] = useState<Find | null>(null);

  const [quickUrl, setQuickUrl] = useState("");
  const [quickError, setQuickError] = useState<string | null>(null);
  const [quickSaving, setQuickSaving] = useState(false);
  const [pendingIds, setPendingIds] = useState<Set<string>>(() => new Set());

  const [toast, setToast] = useState<{
    id: number;
    message: string;
    kind: ToastKind;
  } | null>(null);
  const toastTimer = useRef<number | null>(null);

  const searchRef = useRef<HTMLInputElement>(null);
  const quickRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((message: string, kind: ToastKind = "ok") => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), message, kind });
    toastTimer.current = window.setTimeout(
      () => setToast(null),
      kind === "error" ? 5000 : 3200,
    );
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  // Keep filters in the URL so a filtered shelf can be bookmarked or reloaded.
  useEffect(() => {
    const params = new URLSearchParams();
    const trimmedQuery = query.trim();
    if (trimmedQuery) params.set("q", trimmedQuery);
    if (typeFilter !== "all") params.set("type", typeFilter);
    if (statusFilter !== "all") params.set("status", statusFilter);
    if (categoryFilter !== "all") params.set("cat", categoryFilter);
    if (tagFilter) params.set("tag", tagFilter);
    if (sort !== "newest") params.set("sort", sort);

    const queryString = params.toString();
    const next = queryString
      ? `${window.location.pathname}?${queryString}`
      : window.location.pathname;
    window.history.replaceState(null, "", next);
  }, [query, typeFilter, statusFilter, categoryFilter, tagFilter, sort]);

  // Press "/" to jump to search when no other control is active.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (
        event.key !== "/" ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.defaultPrevented
      ) {
        return;
      }
      const target = event.target;
      if (target instanceof HTMLElement) {
        if (
          target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
        ) {
          return;
        }
      }
      if (editor.open || deleteTarget) return;
      event.preventDefault();
      searchRef.current?.focus();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [editor.open, deleteTarget]);

  const baseFiltered = useMemo(() => {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);

    return finds.filter((find) => {
      if (statusFilter !== "all" && find.status !== statusFilter) return false;
      if (tagFilter && !find.tags.includes(tagFilter)) return false;
      if (terms.length === 0) return true;

      const haystack = [
        find.title,
        find.note,
        find.url,
        find.tags.join(" "),
        TYPE_META[find.type].label,
        STATUS_META[find.status].label,
      ]
        .join(" ")
        .toLowerCase();

      return terms.every((term) => haystack.includes(term));
    });
  }, [finds, query, statusFilter, tagFilter]);

  const typeCounts = useMemo(() => {
    const counts: Record<"all" | FindType, number> = {
      all: baseFiltered.length,
      skill: 0,
      short: 0,
      reference: 0,
      tool: 0,
    };
    for (const find of baseFiltered) counts[find.type] += 1;
    return counts;
  }, [baseFiltered]);

  const typeFiltered = useMemo(
    () =>
      baseFiltered.filter(
        (find) => typeFilter === "all" || find.type === typeFilter,
      ),
    [baseFiltered, typeFilter],
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<"all" | FindCategory, number> = {
      all: typeFiltered.length,
      hero: 0,
      theme: 0,
      components: 0,
      animation: 0,
      effects: 0,
      inspiration: 0,
      other: 0,
    };
    for (const find of typeFiltered) counts[find.category] += 1;
    return counts;
  }, [typeFiltered]);

  const filtered = useMemo(() => {
    const list = typeFiltered.filter(
      (find) => categoryFilter === "all" || find.category === categoryFilter,
    );

    return [...list].sort((a, b) => {
      if (sort === "oldest") {
        return Date.parse(a.createdAt) - Date.parse(b.createdAt);
      }
      if (sort === "title") {
        return a.title.localeCompare(b.title, undefined, {
          sensitivity: "base",
        });
      }
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });
  }, [typeFiltered, categoryFilter, sort]);

  const hasActiveFilters = Boolean(
    query.trim() ||
      typeFilter !== "all" ||
      statusFilter !== "all" ||
      categoryFilter !== "all" ||
      tagFilter,
  );

  const countLabel = hasActiveFilters
    ? `${filtered.length} of ${finds.length} finds`
    : `${finds.length} ${finds.length === 1 ? "find" : "finds"}`;

  function clearFilters() {
    setQuery("");
    setTypeFilter("all");
    setStatusFilter("all");
    setCategoryFilter("all");
    setTagFilter("");
  }

  async function handleQuickAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (quickSaving) return;

    const parsed = parseHttpUrl(quickUrl);
    if (!parsed) {
      setQuickError(
        "Enter a link like https://example.com or a YouTube Shorts URL.",
      );
      quickRef.current?.focus();
      return;
    }

    setQuickError(null);
    setQuickSaving(true);

    try {
      const response = await fetch("/api/finds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: parsed.toString() }),
      });
      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const message =
          typeof data === "object" &&
          data !== null &&
          "error" in data &&
          typeof (data as { error?: unknown }).error === "string"
            ? (data as { error: string }).error
            : "Could not save the find. Try again.";
        showToast(message, "error");
        return;
      }

      const created =
        typeof data === "object" &&
        data !== null &&
        "find" in data
          ? (data as { find: Find }).find
          : null;

      if (!created) {
        showToast(
          "The server sent an unexpected reply. Refresh the page and check your shelf.",
          "error",
        );
        return;
      }

      setFinds((previous) => [
        created,
        ...previous.filter((find) => find.id !== created.id),
      ]);
      setQuickUrl("");
      showToast(`Saved “${shorten(created.title)}” to your shelf.`);
    } catch {
      showToast(
        "Could not reach the server. Check your connection and try again.",
        "error",
      );
    } finally {
      setQuickSaving(false);
    }
  }

  async function handleStatusChange(find: Find, status: FindStatus) {
    if (status === find.status || pendingIds.has(find.id)) return;

    const previousStatus = find.status;
    setFinds((previous) =>
      previous.map((item) =>
        item.id === find.id ? { ...item, status } : item,
      ),
    );
    setPendingIds((previous) => new Set(previous).add(find.id));

    try {
      const response = await fetch(`/api/finds/${find.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const message =
          typeof data === "object" &&
          data !== null &&
          "error" in data &&
          typeof (data as { error?: unknown }).error === "string"
            ? (data as { error: string }).error
            : "Could not update the status. Try again.";
        throw new Error(message);
      }

      const updated =
        typeof data === "object" &&
        data !== null &&
        "find" in data
          ? (data as { find: Find }).find
          : null;

      if (!updated) {
        throw new Error(
          "The server sent an unexpected reply. Refresh the page and check your shelf.",
        );
      }

      setFinds((previous) =>
        previous.map((item) => (item.id === updated.id ? updated : item)),
      );
      showToast(`Moved to “${STATUS_META[updated.status].label}”.`);
    } catch (error) {
      setFinds((previous) =>
        previous.map((item) =>
          item.id === find.id ? { ...item, status: previousStatus } : item,
        ),
      );
      showToast(
        error instanceof Error
          ? error.message
          : "Could not update the status. Try again.",
        "error",
      );
    } finally {
      setPendingIds((previous) => {
        const next = new Set(previous);
        next.delete(find.id);
        return next;
      });
    }
  }

  function handleSaved(saved: Find, created: boolean) {
    setFinds((previous) =>
      created
        ? [saved, ...previous.filter((find) => find.id !== saved.id)]
        : previous.map((find) => (find.id === saved.id ? saved : find)),
    );
    setEditor({ open: false, find: null });
    showToast(
      created
        ? `Added “${shorten(saved.title)}” to your shelf.`
        : "Changes saved.",
    );
  }

  function handleDeleted(deleted: Find) {
    setFinds((previous) =>
      previous.filter((find) => find.id !== deleted.id),
    );
    setDeleteTarget(null);
    showToast(`Deleted “${shorten(deleted.title)}”.`);
  }

  return (
    <div className="app-frame">
      <SiteBackground />

      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <header className="site-header">
        <div className="shell site-header__inner">
          <Logo />

          <div className="header-actions">
            <span
              className="sync-pill"
              data-mode={dbMode}
              title={
                dbMode === "neon"
                  ? "Changes save to your Neon database."
                  : "Local preview only. Changes stay in this project folder."
              }
            >
              <span className="sync-pill__dot" aria-hidden="true" />
              <span className="sync-pill__text">
                {dbMode === "neon" ? "Synced to Neon" : "Local preview"}
              </span>
            </span>

            <Button
              type="button"
              size="sm"
              className="header-add"
              onClick={() => setEditor({ open: true, find: null })}
              aria-label="Add a find"
            >
              <Plus size={16} aria-hidden="true" />
              <span className="header-add__label">Add a find</span>
            </Button>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="hero" aria-labelledby="hero-title">
          <div className="shell hero__grid">
            <div className="hero__copy">
              <h1 className="hero__title" id="hero-title">
                Keep what
                <br />
                catches
                <br />
                your eye.
              </h1>
              <p className="hero__lead">
                Save the UI skills, YouTube Shorts and design references you
                want to come back to. Add a note, tag it, and find it when you
                need it.
              </p>
            </div>

            <div className="capture-wrap">
              <div className="capture-card">
                <h2 className="capture-title">Save a find</h2>
                <p className="capture-desc">
                  Paste a link to save it fast. Add notes and tags later, when
                  you have a minute.
                </p>

                <form
                  className="capture-form"
                  onSubmit={handleQuickAdd}
                  noValidate
                >
                  <div className="capture-field">
                    <label htmlFor="quick-url" className="capture-label">
                      Link
                    </label>
                    <input
                      ref={quickRef}
                      id="quick-url"
                      name="quick-url"
                      type="text"
                      inputMode="url"
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      maxLength={2048}
                      className="capture-input"
                      placeholder="https://…"
                      value={quickUrl}
                      onChange={(event) => {
                        setQuickUrl(event.target.value);
                        if (quickError) setQuickError(null);
                      }}
                      aria-invalid={quickError ? true : undefined}
                      aria-describedby={
                        quickError ? "quick-url-error" : "quick-url-hint"
                      }
                    />
                  </div>

                  {quickError ? (
                    <p id="quick-url-error" className="field-error" role="alert">
                      {quickError}
                    </p>
                  ) : null}

                  <Button
                    type="submit"
                    size="lg"
                    className="capture-submit"
                    disabled={quickSaving}
                    aria-busy={quickSaving || undefined}
                  >
                    {quickSaving ? "Saving…" : "Save link"}
                  </Button>

                  <p id="quick-url-hint" className="capture-hint">
                    A YouTube link uses the video title and lands as a Short
                    with its thumbnail. Everything else starts as a Reference.
                    Use “Add a find” above for notes and tags.
                  </p>
                </form>
              </div>
            </div>
          </div>
        </section>

        <section
          className="shell library"
          id="library"
          aria-labelledby="library-title"
        >
          <div className="library__head">
            <div>
              <h2 className="library__title" id="library-title">
                The shelf
              </h2>
              <p className="library__count" role="status" aria-live="polite">
                {countLabel}
              </p>
            </div>

            <div className="library__tools">
              <div className="search-box" role="search">
                <Search
                  size={17}
                  className="search-box__icon"
                  aria-hidden="true"
                />
                <input
                  ref={searchRef}
                  id="shelf-search"
                  name="q"
                  type="search"
                  className="search-input"
                  placeholder="Search your shelf…"
                  aria-label="Search your shelf"
                  autoComplete="off"
                  spellCheck={false}
                  enterKeyHint="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
                {query ? (
                  <button
                    type="button"
                    className="search-clear"
                    onClick={() => {
                      setQuery("");
                      searchRef.current?.focus();
                    }}
                    aria-label="Clear search"
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                ) : (
                  <kbd className="search-kbd" aria-hidden="true">
                    /
                  </kbd>
                )}
              </div>

              <div className="select-pill">
                <select
                  className="select-pill__native"
                  value={sort}
                  onChange={(event) =>
                    setSort(parseSortParam(event.target.value))
                  }
                  aria-label="Sort finds"
                >
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="title">Title A–Z</option>
                </select>
                <ChevronDown
                  size={15}
                  className="select-pill__chevron"
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>

          <div
            className="category-tabs"
            role="group"
            aria-label="Filter by category"
          >
            <button
              type="button"
              className="filter-tab"
              aria-pressed={categoryFilter === "all"}
              onClick={() => setCategoryFilter("all")}
            >
              <span>All categories</span>
              <span className="filter-tab__count">{categoryCounts.all}</span>
            </button>
            {FIND_CATEGORIES.map((value) => {
              const active = categoryFilter === value;
              return (
                <button
                  key={value}
                  type="button"
                  className="filter-tab"
                  aria-pressed={active}
                  onClick={() =>
                    setCategoryFilter((previous) =>
                      previous === value ? "all" : value,
                    )
                  }
                >
                  <span
                    className="filter-tab__dot"
                    style={{ backgroundColor: CATEGORY_META[value].dot }}
                    aria-hidden="true"
                  />
                  <span>{CATEGORY_META[value].label}</span>
                  <span className="filter-tab__count">
                    {categoryCounts[value]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="filters">
            <div className="type-tabs" role="group" aria-label="Filter by type">
              {TYPE_FILTERS.map((item) => {
                const active = typeFilter === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    className="filter-tab"
                    aria-pressed={active}
                    onClick={() => setTypeFilter(item.value)}
                  >
                    {item.value !== "all" ? (
                      <span
                        className="filter-tab__dot"
                        style={{
                          backgroundColor: TYPE_META[item.value].dot,
                        }}
                        aria-hidden="true"
                      />
                    ) : null}
                    <span>{item.label}</span>
                    <span className="filter-tab__count">
                      {typeCounts[item.value]}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="filter-extras">
              <div className="select-pill select-pill--status">
                <select
                  className="select-pill__native"
                  value={statusFilter}
                  onChange={(event) =>
                    setStatusFilter(parseStatusParam(event.target.value))
                  }
                  aria-label="Filter by status"
                >
                  <option value="all">All statuses</option>
                  {FIND_STATUSES.map((value) => (
                    <option key={value} value={value}>
                      {STATUS_META[value].label}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={15}
                  className="select-pill__chevron"
                  aria-hidden="true"
                />
              </div>

              {tagFilter ? (
                <button
                  type="button"
                  className="active-tag"
                  onClick={() => setTagFilter("")}
                  aria-label={`Remove tag filter ${tagFilter}`}
                >
                  <span>
                    Tagged <strong>#{tagFilter}</strong>
                  </span>
                  <X size={14} aria-hidden="true" />
                </button>
              ) : null}

              {hasActiveFilters ? (
                <button
                  type="button"
                  className="text-button"
                  onClick={clearFilters}
                >
                  Clear filters
                </button>
              ) : null}
            </div>
          </div>

          {filtered.length > 0 ? (
            <div className="finds-grid">
              {filtered.map((find) => (
                <FindCard
                  key={find.id}
                  find={find}
                  busy={pendingIds.has(find.id)}
                  onEdit={(item) => setEditor({ open: true, find: item })}
                  onDelete={(item) => setDeleteTarget(item)}
                  onStatusChange={handleStatusChange}
                  onTagClick={(tag) =>
                    setTagFilter((previous) =>
                      previous === tag ? "" : tag,
                    )
                  }
                />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <span className="empty-state__icon" aria-hidden="true">
                <BookmarkPlus size={26} />
              </span>
              <h3>
                {finds.length === 0
                  ? "Your shelf is empty"
                  : "No finds match those filters"}
              </h3>
              <p>
                {finds.length === 0
                  ? "Paste a link in the box above, or add a find with notes and tags. It will show up here."
                  : "Try a different word, or clear a filter to see more of your shelf."}
              </p>
              {finds.length === 0 ? (
                <Button
                  type="button"
                  onClick={() => setEditor({ open: true, find: null })}
                >
                  <Plus size={17} aria-hidden="true" />
                  Add your first find
                </Button>
              ) : (
                <Button type="button" variant="outline" onClick={clearFilters}>
                  Clear filters
                </Button>
              )}
            </div>
          )}
        </section>
      </main>

      <footer className="site-footer">
        <div className="shell site-footer__inner">
          <p>Built for one pair of eyes.</p>
          <a href="#main" className="footer-link">
            Back to top
          </a>
        </div>
      </footer>

      <FindDialog
        open={editor.open}
        find={editor.find}
        onOpenChange={(open) =>
          setEditor((previous) =>
            open ? previous : { open: false, find: null },
          )
        }
        onSaved={handleSaved}
      />

      <DeleteDialog
        find={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDeleted={handleDeleted}
      />

      <div className="toast-region" aria-live="polite" aria-atomic="true">
        {toast ? (
          <div className={`toast toast--${toast.kind}`} key={toast.id}>
            {toast.kind === "error" ? (
              <CircleAlert size={17} aria-hidden="true" />
            ) : (
              <Check size={17} aria-hidden="true" />
            )}
            <span className="toast__text">{toast.message}</span>
            <button
              type="button"
              className="toast__close"
              onClick={() => setToast(null)}
              aria-label="Dismiss message"
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
