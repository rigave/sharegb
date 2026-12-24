import { Clock, Download, Files, FolderOpen } from "lucide-react";
import ShareLinkBox from "./ShareLinkBox";
import {
  downloadUrl,
  FILE_TTL_DAYS,
  RETENTION_DAYS_LABEL,
  shareUrl,
} from "../config";
import formatFileSize from "../utils/formatFileSize";
import {
  formatExpiry,
  getDaysLeft,
  getExtension,
  getTypeMeta,
} from "../utils/fileMeta";

const SharedBatch = ({ batch }) => {
  const items = batch?.items ?? [];
  if (items.length === 0) return null;

  const latestExpiresAt = items.reduce(
    (latest, item) =>
      new Date(item.expiresAt).getTime() > new Date(latest).getTime()
        ? item.expiresAt
        : latest,
    items[0].expiresAt,
  );
  const totalSize = items.reduce(
    (sum, item) => sum + (Number(item.fileSize) || 0),
    0,
  );
  const daysLeft = getDaysLeft(latestExpiresAt);
  const ttlDays = Math.max(
    ...items.map((item) => item.retentionDays ?? FILE_TTL_DAYS),
  );

  return (
    <div className="p-5 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-brand-violet/30 bg-brand-violet/10 text-brand-violet-dark sm:h-16 sm:w-16">
            <Files className="h-7 w-7 sm:h-8 sm:w-8" />
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-extrabold tracking-[0.18em] text-brand-violet uppercase">
              Files shared with you
            </p>
            <h1 className="mt-1 text-xl font-extrabold tracking-tight break-words text-brand-ink sm:text-2xl">
              {items.length}{" "}
              {items.length === 1
                ? "file is ready to download"
                : "files are ready to download"}
            </h1>
            <p className="mt-1 text-sm font-medium text-brand-ink/50">
              {formatFileSize(totalSize)} total · deleted automatically after{" "}
              {RETENTION_DAYS_LABEL}
            </p>
          </div>
        </div>

        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${
            daysLeft <= 1
              ? "bg-brand-yellow text-brand-ink"
              : "bg-brand-lavender/20 text-brand-violet-dark"
          }`}>
          <Clock className="h-3.5 w-3.5" />
          {formatExpiry(latestExpiresAt)}
        </span>
      </div>

      <ul className="mt-6 space-y-3">
        {items.map((item) => {
          const meta = getTypeMeta(item.fileType);
          const extension = getExtension(item.fileName).toUpperCase();

          return (
            <li
              key={item._id}
              className="flex flex-col gap-3 rounded-2xl border border-brand-ink/10 bg-brand-mist/45 p-3.5 sm:flex-row sm:items-center sm:gap-4 sm:p-4">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${meta.badge}`}>
                  <span className="max-w-full truncate px-1 text-[10px] font-extrabold tracking-tight">
                    {extension}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <p
                    className="text-sm font-bold break-words text-brand-ink sm:text-base"
                    title={item.fileName}>
                    {item.fileName}
                  </p>
                  {item.relativePath && (
                    <p
                      className="mt-0.5 flex items-center gap-1 text-xs font-medium text-brand-ink/45"
                      title={item.relativePath}>
                      <FolderOpen className="h-3 w-3 shrink-0" />
                      <span className="truncate">{item.relativePath}</span>
                    </p>
                  )}
                  <p className="mt-0.5 text-xs font-medium text-brand-ink/50">
                    {meta.label} · {formatFileSize(item.fileSize)} ·{" "}
                    {formatExpiry(item.expiresAt)}
                  </p>
                </div>
              </div>

              <a
                href={downloadUrl(item._id)}
                aria-label={`Download ${item.fileName}`}
                className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-violet px-4 py-2.5 text-sm font-bold text-white shadow-[0_14px_30px_-18px_rgba(102,92,235,0.95)] transition hover:bg-brand-violet-dark sm:w-auto">
                <Download className="h-4 w-4 shrink-0" />
                Download
              </a>
            </li>
          );
        })}
      </ul>

      <ShareLinkBox
        url={shareUrl(batch.batchId)}
        ttlDays={ttlDays}
        fileCount={items.length}
      />

      <p className="mt-5 rounded-xl border border-brand-ink/10 bg-brand-mist/70 px-4 py-3 text-xs leading-relaxed text-brand-ink/60">
        This one link opens {items.length === 1 ? "the file" : "every file"}{" "}
        above. It works until {new Date(latestExpiresAt).toLocaleString()}
        {daysLeft > 0
          ? ` — the last file has ${daysLeft} ${daysLeft === 1 ? "day" : "days"} left. After that, ${items.length === 1 ? "the file is" : "the files are"} deleted automatically.`
          : "."}
      </p>
    </div>
  );
};

export default SharedBatch;
