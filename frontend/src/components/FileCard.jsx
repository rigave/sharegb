import { Check, Copy, Download, Mail, Trash } from "lucide-react";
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

const FileCard = ({ file, openModal, onEmail }) => {
  const meta = getTypeMeta(file.fileType);
  const extension = getExtension(file.fileName).toUpperCase();
  const daysLeft = getDaysLeft(file.expiresAt);
  const { copied, copy } = useCopy();

  const handleCopy = () => {
    copy(shareUrl(file._id));
  };

  return (
    <div className="grid grid-cols-12 items-center gap-3 border-b border-brand-ink/10 px-4 py-4 transition last:border-b-0 hover:bg-brand-mist/60">
      <div className="col-span-12 flex min-w-0 items-center gap-3 md:col-span-5">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${meta.badge}`}>
          <span className="max-w-full truncate px-1 text-[10px] font-extrabold tracking-tight">
            {extension}
          </span>
        </div>

        <div className="min-w-0">
          <h3 className="truncate font-bold text-brand-ink">{file.fileName}</h3>
          <p className="truncate text-xs text-brand-ink/45">{file.mimeType}</p>
          <p className="text-xs text-brand-ink/45 md:hidden">
            {formatFileSize(file.fileSize)} · {meta.label}
          </p>
        </div>
      </div>

      <p className="hidden text-sm font-semibold text-brand-ink/75 md:col-span-1 md:block">
        {formatFileSize(file.fileSize)}
      </p>

      <div className="hidden text-sm text-brand-ink/60 md:col-span-2 md:block">
        <p>{formatDate(file.createdAt)}</p>
      </div>

      <div className="col-span-6 md:col-span-2">
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold ${
            daysLeft <= 1
              ? "bg-brand-yellow text-brand-ink"
              : "bg-brand-lavender/20 text-brand-violet-dark"
          }`}>
          {formatExpiry(file.expiresAt)}
        </span>
        <p className="mt-1 hidden text-[11px] text-brand-ink/45 sm:block">
          {formatDate(file.expiresAt)}
        </p>
      </div>

      <div className="col-span-6 flex justify-end gap-2 md:col-span-2">
        <button
          type="button"
          onClick={() => onEmail?.(file)}
          title="Send by email"
          aria-label="Send file by email"
          className="cursor-pointer rounded-full border border-brand-ink/15 p-2.5 text-brand-ink transition hover:border-brand-violet hover:bg-brand-violet hover:text-white">
          <Mail className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={handleCopy}
          title={copied ? "Link copied" : "Copy share link"}
          aria-label="Copy share link"
          className={`cursor-pointer rounded-full border p-2.5 transition ${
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
          className="cursor-pointer rounded-full border border-brand-ink/15 p-2.5 text-brand-ink transition hover:border-brand-violet hover:bg-brand-violet hover:text-white">
          <Download className="h-4 w-4" />
        </a>

        <button
          type="button"
          onClick={() => openModal(file._id)}
          title="Delete file"
          aria-label="Delete file"
          className="cursor-pointer rounded-full border border-red-200 p-2.5 text-red-500 transition hover:border-red-500 hover:bg-red-50">
          <Trash className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export default FileCard;
