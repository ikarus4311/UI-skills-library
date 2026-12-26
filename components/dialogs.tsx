"use client";

import { useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  CATEGORY_META,
  FIND_CATEGORIES,
  FIND_STATUSES,
  FIND_TYPES,
  STATUS_META,
  TYPE_META,
  validateNewFind,
  type FieldErrors,
  type Find,
  type FindCategory,
  type FindStatus,
  type FindType,
} from "@/lib/finds";

/* ------------------------------------------------------------------ */
/* Add / edit dialog                                                   */
/* ------------------------------------------------------------------ */

type FindDialogProps = {
  open: boolean;
  find: Find | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (find: Find, created: boolean) => void;
};

export function FindDialog({
  open,
  find,
  onOpenChange,
  onSaved,
}: FindDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="find-dialog">
        <FindForm
          key={find?.id ?? "new"}
          find={find}
          onOpenChange={onOpenChange}
          onSaved={onSaved}
        />
      </DialogContent>
    </Dialog>
  );
}

type FindFormProps = {
  find: Find | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (find: Find, created: boolean) => void;
};

function FindForm({ find, onOpenChange, onSaved }: FindFormProps) {
  const [url, setUrl] = useState(find?.url ?? "");
  const [title, setTitle] = useState(find?.title ?? "");
  const [type, setType] = useState<FindType>(find?.type ?? "reference");
  const [category, setCategory] = useState<FindCategory>(
    find?.category ?? "other",
  );
  const [status, setStatus] = useState<FindStatus>(find?.status ?? "to-try");
  const [tagsText, setTagsText] = useState(find?.tags.join(", ") ?? "");
  const [note, setNote] = useState(find?.note ?? "");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);

  const urlRef = useRef<HTMLInputElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const tagsRef = useRef<HTMLInputElement>(null);
  const noteRef = useRef<HTMLTextAreaElement>(null);

  function clearError(field: keyof FieldErrors) {
    setErrors((previous) => {
      if (!previous[field] && !previous.form) return previous;
      const next = { ...previous };
      delete next[field];
      delete next.form;
      return next;
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const rawTags = tagsText
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);

    const validation = validateNewFind({
      url,
      title,
      note,
      type,
      category,
      status,
      tags: rawTags,
    });

    const nextErrors: FieldErrors = {};
    if (!title.trim()) nextErrors.title = "Add a short title.";
    if (rawTags.length > 10) nextErrors.tags = "Use up to 10 tags.";

    if (!validation.ok) {
      for (const key of Object.keys(validation.errors) as Array<
        keyof FieldErrors
      >) {
        if (validation.errors[key] && !nextErrors[key]) {
          nextErrors[key] = validation.errors[key];
        }
      }
    }

    if (Object.keys(nextErrors).length > 0 || !validation.ok) {
      setErrors(nextErrors);
      requestAnimationFrame(() => {
        if (nextErrors.url) urlRef.current?.focus();
        else if (nextErrors.title) titleRef.current?.focus();
        else if (nextErrors.tags) tagsRef.current?.focus();
        else if (nextErrors.note) noteRef.current?.focus();
      });
      return;
    }

    const payload = { ...validation.value, title: title.trim() };
    setSaving(true);

    try {
      const response = await fetch(
        find ? `/api/finds/${find.id}` : "/api/finds",
        {
          method: find ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const message =
          typeof data === "object" &&
          data !== null &&
          "error" in data &&
          typeof (data as { error?: unknown }).error === "string"
            ? (data as { error: string }).error
            : "Could not save the find. Try again.";
        setErrors({ form: message });
        return;
      }

      const saved =
        typeof data === "object" && data !== null && "find" in data
          ? (data as { find: Find }).find
          : null;

      if (!saved) {
        setErrors({
          form: "The server sent an unexpected reply. Refresh the page and check your shelf.",
        });
        return;
      }

      onSaved(saved, !find);
    } catch {
      setErrors({
        form: "Could not reach the server. Check your connection and try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <DialogHeader className="dialog-heading">
        <DialogTitle className="dialog-title">
          {find ? "Edit find" : "Add a find"}
        </DialogTitle>
        <DialogDescription className="dialog-description">
          {find
            ? "Update the link, category, notes or where it sits on your shelf."
            : "Save a skill, Short, reference or tool. Only the link is required. Pick a category so you can filter it later."}
        </DialogDescription>
      </DialogHeader>

      <form className="find-form" onSubmit={handleSubmit} noValidate>
        <div className="form-field">
          <Label htmlFor="find-url" className="form-label">
            Link
          </Label>
          <Input
            ref={urlRef}
            id="find-url"
            name="url"
            type="text"
            inputMode="url"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={2048}
            className="form-input"
            placeholder="https://example.com/article…"
            value={url}
            onChange={(event) => {
              setUrl(event.target.value);
              clearError("url");
            }}
            aria-invalid={errors.url ? true : undefined}
            aria-describedby={errors.url ? "find-url-error" : undefined}
          />
          {errors.url ? (
            <p id="find-url-error" className="field-error">
              {errors.url}
            </p>
          ) : null}
        </div>

        <div className="form-field">
          <Label htmlFor="find-title" className="form-label">
            Title
          </Label>
          <Input
            ref={titleRef}
            id="find-title"
            name="title"
            type="text"
            autoComplete="off"
            maxLength={160}
            className="form-input"
            placeholder="Name this find…"
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              clearError("title");
            }}
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={errors.title ? "find-title-error" : undefined}
          />
          {errors.title ? (
            <p id="find-title-error" className="field-error">
              {errors.title}
            </p>
          ) : null}
        </div>

        <fieldset className="form-field form-fieldset">
          <legend className="form-label">Category</legend>
          <div className="choice-row">
            {FIND_CATEGORIES.map((value) => (
              <label key={value} className="choice">
                <input
                  type="radio"
                  name="category"
                  value={value}
                  checked={category === value}
                  onChange={() => {
                    setCategory(value);
                    clearError("category");
                  }}
                  className="sr-only"
                />
                <span
                  className="choice__dot"
                  style={{ backgroundColor: CATEGORY_META[value].dot }}
                  aria-hidden="true"
                />
                {CATEGORY_META[value].label}
              </label>
            ))}
          </div>
          {errors.category ? (
            <p className="field-error">{errors.category}</p>
          ) : (
            <p className="field-help">
              What this link is for. Filter your shelf by category later.
            </p>
          )}
        </fieldset>

        <div className="form-grid">
          <fieldset className="form-field form-fieldset">
            <legend className="form-label">Type</legend>
            <div className="choice-row">
              {FIND_TYPES.map((value) => (
                <label key={value} className="choice">
                  <input
                    type="radio"
                    name="type"
                    value={value}
                    checked={type === value}
                    onChange={() => {
                      setType(value);
                      clearError("type");
                    }}
                    className="sr-only"
                  />
                  <span
                    className="choice__dot"
                    style={{ backgroundColor: TYPE_META[value].dot }}
                    aria-hidden="true"
                  />
                  {TYPE_META[value].label}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="form-field form-fieldset">
            <legend className="form-label">Status</legend>
            <div className="choice-row">
              {FIND_STATUSES.map((value) => (
                <label key={value} className="choice">
                  <input
                    type="radio"
                    name="status"
                    value={value}
                    checked={status === value}
                    onChange={() => {
                      setStatus(value);
                      clearError("status");
                    }}
                    className="sr-only"
                  />
                  <span
                    className="choice__dot"
                    style={{ backgroundColor: STATUS_META[value].dot }}
                    aria-hidden="true"
                  />
                  {STATUS_META[value].label}
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="form-field">
          <Label htmlFor="find-tags" className="form-label">
            Tags
          </Label>
          <Input
            ref={tagsRef}
            id="find-tags"
            name="tags"
            type="text"
            autoComplete="off"
            maxLength={320}
            className="form-input"
            placeholder="e.g. typography, animation…"
            value={tagsText}
            onChange={(event) => {
              setTagsText(event.target.value);
              clearError("tags");
            }}
            aria-invalid={errors.tags ? true : undefined}
            aria-describedby={errors.tags ? "find-tags-error" : "find-tags-help"}
          />
          {errors.tags ? (
            <p id="find-tags-error" className="field-error">
              {errors.tags}
            </p>
          ) : (
            <p id="find-tags-help" className="field-help">
              Separate tags with commas. Up to 10 tags.
            </p>
          )}
        </div>

        <div className="form-field">
          <Label htmlFor="find-note" className="form-label">
            Note
          </Label>
          <Textarea
            ref={noteRef}
            id="find-note"
            name="note"
            rows={2}
            autoComplete="off"
            maxLength={2000}
            className="form-input form-textarea"
            placeholder="What do you want to remember or try?…"
            value={note}
            onChange={(event) => {
              setNote(event.target.value);
              clearError("note");
            }}
            aria-invalid={errors.note ? true : undefined}
            aria-describedby={errors.note ? "find-note-error" : undefined}
          />
          {errors.note ? (
            <p id="find-note-error" className="field-error">
              {errors.note}
            </p>
          ) : null}
        </div>

        {errors.form ? (
          <p className="form-error" role="alert">
            {errors.form}
          </p>
        ) : null}

        <div className="dialog-actions">
          <Button
            type="button"
            variant="outline"
            className="dialog-button"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            className="dialog-button"
            disabled={saving}
            aria-busy={saving || undefined}
          >
            {saving ? "Saving…" : find ? "Save changes" : "Add find"}
          </Button>
        </div>
      </form>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Delete confirmation                                                 */
/* ------------------------------------------------------------------ */

type DeleteDialogProps = {
  find: Find | null;
  onClose: () => void;
  onDeleted: (find: Find) => void;
};

export function DeleteDialog({
  find,
  onClose,
  onDeleted,
}: DeleteDialogProps) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleOpenChange(next: boolean) {
    if (deleting) return;
    if (!next) {
      setError(null);
      onClose();
    }
  }

  async function handleDelete() {
    if (!find || deleting) return;
    setDeleting(true);
    setError(null);
    try {
      const response = await fetch(`/api/finds/${find.id}`, {
        method: "DELETE",
      });
      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const message =
          typeof data === "object" &&
          data !== null &&
          "error" in data &&
          typeof (data as { error?: unknown }).error === "string"
            ? (data as { error: string }).error
            : "Could not delete the find. Try again.";
        setError(message);
        return;
      }

      onDeleted(find);
      setError(null);
    } catch {
      setError(
        "Could not reach the server. Check your connection and try again.",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog open={Boolean(find)} onOpenChange={handleOpenChange}>
      <DialogContent className="small-dialog">
        <DialogHeader className="dialog-heading">
          <DialogTitle className="dialog-title dialog-title--wrap">
            {find ? `Delete “${find.title}”?` : "Delete this find?"}
          </DialogTitle>
          <DialogDescription className="dialog-description">
            This removes it from your shelf for good. You cannot undo this.
          </DialogDescription>
        </DialogHeader>

        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="dialog-actions">
          <Button
            type="button"
            variant="outline"
            className="dialog-button"
            onClick={() => handleOpenChange(false)}
            disabled={deleting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            className="dialog-button"
            onClick={handleDelete}
            disabled={deleting}
            aria-busy={deleting || undefined}
          >
            {deleting ? "Deleting…" : "Delete find"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
