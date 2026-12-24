import { useState } from "react";
import { Clock, Files, Folder, X } from "lucide-react";
import ShareLinkBox from "./ShareLinkBox";
import EmailShareForm from "./EmailShareForm";
import FileInfo from "./FileInfo";
import { FILE_TTL_DAYS, shareUrl } from "../config";
import formatFileSize from "../utils/formatFileSize";
import {
  formatDate,
  formatExpiry,
  getDaysLeft,
  getExtension,
  getTypeMeta,
} from "../utils/fileMeta";

const ShareResult = ({ share, onDismiss }) => {
  const items = Array.isArray(share)
    ? share
    : (share?.items ?? (share?.item ? [share.item] : []));
  const [selectedId, setSelectedId] = useState("all");

  if (items.length === 0) return null;

  const batchId =
    items.length > 1 &&
    items.every(
      (entry) => entry.batchId && entry.batchId === items[0].batchId,
    )
      ? items[0].batchId
      : null;
  const viewingAll =
    Boolean(batchId) &&
    (selectedId === "all" ||
      !items.some((entry) => entry._id === selectedId));
  const item = viewingAll
    ? null
    : (items.find((entry) => entry._id === selectedId) ??
      items[items.length - 1]);

  const batchExpiry = items.reduce(
    (latest, entry) =>
      new Date(entry.expiresAt).getTime() > new Date(latest).getTime()
        ? entry.expiresAt
        : latest,
    items[0].expiresAt,
  );
  const batchTtlDays = Math.max(
    ...items.map((entry) => entry.retentionDays ?? FILE_TTL_DAYS),
  );

  const daysLeft = getDaysLeft(viewingAll ? batchExpiry : item.expiresAt);
  const ttlDays = viewingAll
    ? batchTtlDays
    : (item.retentionDays ?? FILE_TTL_DAYS);
  const meta = getTypeMeta(item?.fileType);

  const selectAll = () => setSelectedId("all");

  return (
    <section
      id="share-result"
      className="relative overflow-hidden rounded-2xl border border-brand-ink/5 bg-white p-5 shadow-[0_26px_60px_-40px_rgba(51,49,47,0.45)] sm:p-7">
      <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-brand-violet via-brand-lavender to-brand-yellow" />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-bold tracking-[0.18em] text-brand-violet uppercase">
            Upload complete
          </p>
          <h2 className="mt-1.5 text-xl font-extrabold tracking-tight text-brand-ink sm:text-2xl">
            {items.length > 1
              ? `${items.length} files are ready to share`
              : "Your file is ready to share"}
          </h2>
          <p className="mt-1 text-sm text-brand-ink/55">
            {items.length > 1
              ? viewingAll
                ? "Copy one link to share the whole batch. Recipients can view every file and download each one from that page."
                : 'Anyone with this link can download this file only. Pick "All files" above to share the whole batch with one link.'
              : `Send this ${meta.label.toLowerCase()} by email or copy the share link. Anyone with the link can download it.`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-yellow px-3 py-1.5 text-xs font-bold text-brand-ink">
            <Clock className="h-3.5 w-3.5" />
            {daysLeft} {daysLeft === 1 ? "day" : "days"} left
          </span>

          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              title="Dismiss"
              aria-label="Dismiss share details"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-brand-ink/10 text-brand-ink/40 transition hover:border-brand-ink/20 hover:text-brand-ink">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {items.length > 1 && (
        <div
          role="tablist"
          aria-label="Uploaded files"
          className="mt-4 flex max-h-28 flex-wrap gap-2 overflow-y-auto overscroll-contain">
          {batchId && (
            <button
              type="button"
              role="tab"
              aria-selected={viewingAll}
              onClick={selectAll}
              title="Share every file with one link"
              className={`inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition focus:ring-4 focus:ring-brand-violet/15 focus:outline-none ${
                viewingAll
                  ? "border-brand-violet bg-brand-violet text-white"
                  : "border-brand-ink/10 bg-white text-brand-ink/65 hover:border-brand-violet/40 hover:text-brand-ink"
              }`}>
              <Files className="h-3 w-3 shrink-0" />
              <span className="truncate">All files ({items.length})</span>
            </button>
          )}
          {items.map((entry) => {
            const selected = !viewingAll && entry._id === item._id;
            return (
              <button
                key={entry._id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setSelectedId(entry._id)}
                title={entry.relativePath || entry.fileName}
                className={`inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition focus:ring-4 focus:ring-brand-violet/15 focus:outline-none sm:max-w-[260px] ${
                  selected
                    ? "border-brand-violet bg-brand-violet text-white"
                    : "border-brand-ink/10 bg-white text-brand-ink/65 hover:border-brand-violet/40 hover:text-brand-ink"
                }`}>
                {entry.relativePath && (
                  <Folder className="h-3 w-3 shrink-0" />
                )}
                <span className="truncate">
                  {entry.relativePath || entry.fileName}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {viewingAll ? (
        <>
          <ShareLinkBox
            url={shareUrl(batchId)}
            ttlDays={ttlDays}
            fileCount={items.length}
          />

          <EmailShareForm
            key={`batch-${batchId}`}
            batch={{
              batchId,
              files: items,
              expiresAt: batchExpiry,
              retentionDays: ttlDays,
            }}
          />

          <div className="mt-6">
            <p className="mb-2 text-[11px] font-bold tracking-wider text-brand-ink/45 uppercase">
              Files in this link
            </p>
            <div className="space-y-2.5">
              {items.map((entry) => {
                const entryMeta = getTypeMeta(entry.fileType);
                const extension = getExtension(entry.fileName).toUpperCase();
                return (
                  <div
                    key={entry._id}
                    data-file-id={entry._id}
                    className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-brand-ink/10 bg-brand-mist/70 px-3.5 py-3 sm:px-4">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${entryMeta.badge}`}>
                        <span className="max-w-full truncate px-1 text-[9px] font-extrabold tracking-tight">
                          {extension}
                        </span>
                      </span>
                      <div className="min-w-0 flex-1">
                        <p
                          className="truncate text-sm font-bold text-brand-ink"
                          title={entry.fileName}>
                          {entry.fileName}
                        </p>
                        {entry.relativePath ? (
                          <p
                            className="flex items-center gap-1 text-[11px] text-brand-ink/45"
                            title={entry.relativePath}>
                            <Folder className="h-3 w-3 shrink-0" />
                            <span className="truncate">
                              {entry.relativePath}
                            </span>
                          </p>
                        ) : null}
                        <p className="mt-0.5 text-[11px] text-brand-ink/45">
                          {formatFileSize(entry.fileSize)} ·{" "}
                          {formatExpiry(entry.expiresAt)}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-brand-ink/10 bg-white px-2.5 py-1.5 text-[11px] font-bold text-brand-ink/50">
                      Code
                      <span
                        data-delete-code={entry.deleteCode ?? ""}
                        className="font-mono text-sm tracking-[0.18em] text-brand-ink">
                        {entry.deleteCode ?? "—"}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="mt-4 rounded-xl border border-brand-ink/10 bg-brand-mist/70 px-4 py-3 text-xs leading-relaxed text-brand-ink/60">
            Keep each file&apos;s 4-digit delete code private. Each code removes
            that individual file from storage before it is deleted automatically
            after {ttlDays} days.
          </p>
        </>
      ) : (
        <>
          <ShareLinkBox url={shareUrl(item._id)} ttlDays={ttlDays} />

          <EmailShareForm key={item._id} file={item} />

          <div className="mt-6">
            <FileInfo file={item} showDeleteCode />
          </div>

          <p className="mt-4 rounded-xl border border-brand-ink/10 bg-brand-mist/70 px-4 py-3 text-xs leading-relaxed text-brand-ink/60">
            Keep the 4-digit delete code private. It lets you remove this file
            from storage before it is deleted automatically on{" "}
            {formatDate(item.expiresAt)}.
          </p>
        </>
      )}
    </section>
  );
};

export default ShareResult;
