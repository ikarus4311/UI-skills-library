"use client";

import { useState } from "react";
import {
  ChevronDown,
  ExternalLink,
  Pencil,
  Play,
  Trash2,
} from "lucide-react";

import {
  CATEGORY_META,
  FIND_STATUSES,
  STATUS_META,
  TYPE_META,
  hostOf,
  isFindStatus,
  monogramFor,
  youtubeThumbnailUrls,
  type Find,
  type FindStatus,
} from "@/lib/finds";

type FindCardProps = {
  find: Find;
  busy: boolean;
  onEdit: (find: Find) => void;
  onDelete: (find: Find) => void;
  onStatusChange: (find: Find, status: FindStatus) => void;
  onTagClick: (tag: string) => void;
};

export function FindCard({
  find,
  busy,
  onEdit,
  onDelete,
  onStatusChange,
  onTagClick,
}: FindCardProps) {
  const host = hostOf(find.url);
  const type = TYPE_META[find.type];
  const category = CATEGORY_META[find.category];
  const status = STATUS_META[find.status];
  const thumbnailUrls = youtubeThumbnailUrls(find.url);
  const [failed, setFailed] = useState<{ url: string; count: number } | null>(
    null,
  );
  const failedCount = failed?.url === find.url ? failed.count : 0;
  const thumbnail = thumbnailUrls[failedCount] ?? null;
  const showThumbnail = Boolean(thumbnail);
  const monogram = monogramFor(host);
  const titleId = `find-title-${find.id}`;

  return (
    <article
      className="find-card"
      aria-labelledby={titleId}
      data-type={find.type}
    >
      <div
        className="find-preview"
        style={{ background: showThumbnail ? "#17161d" : monogram.bg }}
      >
        {showThumbnail && thumbnail ? (
          <>
            {/* Direct image URL: avoids the Next.js optimizer delaying or failing YouTube thumbnails. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={thumbnail}
              alt=""
              width={480}
              height={360}
              decoding="async"
              referrerPolicy="no-referrer"
              className="find-preview__image"
              onError={() =>
                setFailed({
                  url: find.url,
                  count: failedCount + 1,
                })
              }
            />
            <span className="find-preview__play" aria-hidden="true">
              <Play size={13} fill="currentColor" />
            </span>
          </>
        ) : (
          <div
            className="find-monogram"
            aria-hidden="true"
            style={{ background: monogram.bg, color: monogram.fg }}
          >
            <span className="find-monogram__initials">{monogram.initials}</span>
            <span className="find-monogram__host">{host}</span>
          </div>
        )}
      </div>

      <div className="find-body">
        <div className="find-meta">
          <span className="type-chip" style={{ backgroundColor: type.chip }}>
            <span
              className="type-chip__dot"
              style={{ backgroundColor: type.dot }}
              aria-hidden="true"
            />
            {type.label}
          </span>
          <span
            className="type-chip type-chip--category"
            style={{ backgroundColor: category.chip }}
            title={`Category: ${category.label}`}
          >
            {category.label}
          </span>
          <span className="find-host" title={host}>
            {host}
          </span>
          <div className="find-actions">
            <button
              type="button"
              className="icon-button"
              onClick={() => onEdit(find)}
              aria-label={`Edit ${find.title}`}
              title="Edit find"
            >
              <Pencil size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="icon-button icon-button--danger"
              onClick={() => onDelete(find)}
              aria-label={`Delete ${find.title}`}
              title="Delete find"
            >
              <Trash2 size={15} aria-hidden="true" />
            </button>
          </div>
        </div>

        <h3 className="find-title" id={titleId}>
          <a
            className="find-title__link"
            href={find.url}
            target="_blank"
            rel="noopener noreferrer"
            title={find.title}
          >
            <span className="find-title__text">{find.title}</span>
            <ExternalLink
              size={15}
              className="find-title__icon"
              aria-hidden="true"
            />
          </a>
        </h3>

        {find.note ? <p className="find-note">{find.note}</p> : null}

        <div className="find-footer">
          {find.tags.length > 0 ? (
            <div className="find-tags" aria-label="Tags">
              {find.tags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className="tag-button"
                  onClick={() => onTagClick(tag)}
                  aria-label={`Filter by tag ${tag}`}
                >
                  #{tag}
                </button>
              ))}
            </div>
          ) : (
            <span aria-hidden="true" />
          )}

          <label className="status-control">
            <span className="sr-only">Status for {find.title}</span>
            <span
              className="status-control__dot"
              style={{ backgroundColor: status.dot }}
              aria-hidden="true"
            />
            <select
              className="status-select"
              value={find.status}
              disabled={busy}
              onChange={(event) => {
                const next = event.target.value;
                if (isFindStatus(next)) onStatusChange(find, next);
              }}
              style={{ backgroundColor: status.bg }}
              aria-label={`Status for ${find.title}`}
            >
              {FIND_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {STATUS_META[value].label}
                </option>
              ))}
            </select>
            <ChevronDown
              size={14}
              className="status-control__chevron"
              aria-hidden="true"
            />
          </label>
        </div>
      </div>
    </article>
  );
}
