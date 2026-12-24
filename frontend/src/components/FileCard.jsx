import { Check, Copy, Download, Files, Folder, Mail, Trash } from "lucide-react";
import { downloadUrl, shareUrl } from "../config";
import useCopy from "../hooks/useCopy";
import {
  formatDate,
  formatExpiry,
  getDaysLeft,
  getExtension,
  getTypeMeta,
} from "../utils/fileMeta";
import formatFileSize from "../utils/formatFileSize";

const FileCard = ({ file, openModal, onEmail, batchCount = 0 }) => {
  const meta = getTypeMeta(file.fileType);
  const extension = getExtension(file.fileName).toUpperCase();
  const daysLeft = getDaysLeft(file.expiresAt);
  const { copied, copy } = useCopy();
  const batchLinkCopy = useCopy();

  const handleCopy = () => {
    copy(shareUrl(file._id));
  };

  const handleCopyBatch = () => {
    if (file.batchId) batchLinkCopy.copy(shareUrl(file.batchId));
  };

  const iconButtonClass =
    "inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border transition";

  return (
    <div className="grid grid-cols-12 items-center gap-x-3 gap-y-3 border-b border-brand-ink/10 px-4 py-4 transition last:border-b-0 hover:bg-brand-mist/60 sm:px-5 md:gap-y-0">
      <div className="col-span-12 flex min-w-0 items-center gap-3 xl:col-span-4">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${meta.badge}`}>
          <span className="max-w-full truncate px-1 text-[10px] font-extrabold tracking-tight">
            {extension}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <h3
            className="truncate font-bold text-brand-ink"
            title={file.fileName}>
            {file.fileName}
          </h3>
          {file.relativePath ? (
            <p
              className="flex items-center gap-1 text-xs text-brand-ink/45"
              title={file.relativePath}>
              <Folder className="h-3 w-3 shrink-0" />
              <span className="truncate">{file.relativePath}</span>
            </p>
          ) : (
            <p className="truncate text-xs text-brand-ink/45">
              {file.mimeType}
            </p>
          )}
          <p className="mt-0.5 text-xs text-brand-ink/45 xl:hidden">
            {formatFileSize(file.fileSize)} · {meta.label} ·{" "}
            {formatDate(file.createdAt)}
          </p>
        </div>
      </div>

      <p className="hidden text-sm font-semibold text-brand-ink/75 xl:col-span-1 xl:block">
        {formatFileSize(file.fileSize)}
      </p>

      <div className="hidden text-sm text-brand-ink/60 xl:col-span-2 xl:block">
        <p>{formatDate(file.createdAt)}</p>
      </div>

      <div className="col-span-12 flex items-center justify-between gap-2 sm:col-span-6 xl:col-span-2 xl:block">
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold ${
            daysLeft <= 1
              ? "bg-brand-yellow text-brand-ink"
              : "bg-brand-lavender/20 text-brand-violet-dark"
          }`}>
          {formatExpiry(file.expiresAt)}
        </span>
        <p className="text-[11px] text-brand-ink/45 xl:mt-1">
          {formatDate(file.expiresAt)}
        </p>
      </div>

      <div className="col-span-12 flex items-center justify-end gap-2 sm:col-span-6 xl:col-span-3">
        <button
          type="button"
          onClick={() => onEmail?.(file)}
          title="Send by email"
          aria-label="Send file by email"
          className={`${iconButtonClass} border-brand-ink/15 text-brand-ink hover:border-brand-violet hover:bg-brand-violet hover:text-white`}>
          <Mail className="h-4 w-4" />
        </button>

        {batchCount > 1 && file.batchId && (
          <button
            type="button"
            onClick={handleCopyBatch}
            title={
              batchLinkCopy.copied
                ? "Link for all files copied"
                : `Copy one link for all ${batchCount} files`
            }
            aria-label={`Copy link for all ${batchCount} files in this batch`}
            className={`${iconButtonClass} ${
              batchLinkCopy.copied
                ? "border-brand-ink bg-brand-yellow text-brand-ink"
                : "border-brand-ink/15 text-brand-violet hover:border-brand-violet hover:bg-brand-violet/5"
            }`}>
            {batchLinkCopy.copied ? (
              <Check className="h-4 w-4" />
            ) : (
              <Files className="h-4 w-4" />
            )}
          </button>
        )}

        <button
          type="button"
          onClick={handleCopy}
          title={copied ? "Link copied" : "Copy share link"}
          aria-label="Copy share link"
          className={`${iconButtonClass} ${
            copied
              ? "border-brand-ink bg-brand-yellow text-brand-ink"
              : "border-brand-ink/15 text-brand-violet hover:border-brand-violet hover:bg-brand-violet/5"
          }`}>
          {copied ? (
            <Check className="h-4 w-4" />
          ) : (
            <Copy className="h-4 w-4" />
          )}
        </button>

        <a
          href={downloadUrl(file._id)}
          title="Download file"
          aria-label="Download file"
          className={`${iconButtonClass} border-brand-ink/15 text-brand-ink hover:border-brand-violet hover:bg-brand-violet hover:text-white`}>
          <Download className="h-4 w-4" />
        </a>

        <button
          type="button"
          onClick={() => openModal(file._id)}
          title="Delete file"
          aria-label="Delete file"
          className={`${iconButtonClass} border-red-200 text-red-500 hover:border-red-500 hover:bg-red-50`}>
          <Trash className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export default FileCard;
