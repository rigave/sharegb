import { useEffect } from "react";
import { X } from "lucide-react";
import ShareLinkBox from "./ShareLinkBox";
import EmailShareForm from "./EmailShareForm";
import { FILE_TTL_DAYS, shareUrl } from "../config";
import formatFileSize from "../utils/formatFileSize";
import { getExtension, getTypeMeta } from "../utils/fileMeta";

const EmailShareModal = ({ file, onClose }) => {
  useEffect(() => {
    if (!file) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [file, onClose]);

  if (!file) return null;

  const meta = getTypeMeta(file.fileType);
  const extension = getExtension(file.fileName).toUpperCase();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-brand-ink/45 px-4 py-8 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-modal-title"
        className="my-auto max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-2xl border border-brand-ink/10 bg-white p-5 shadow-[0_30px_80px_-30px_rgba(51,49,47,0.6)] sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${meta.badge}`}>
              <span className="max-w-full truncate px-1 text-[10px] font-extrabold tracking-tight">
                {extension}
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-extrabold tracking-[0.18em] text-brand-violet uppercase">
                Share file
              </p>
              <h2
                id="share-modal-title"
                className="truncate text-lg font-extrabold text-brand-ink">
                {file.fileName}
              </h2>
              <p className="text-xs font-medium text-brand-ink/50">
                {formatFileSize(file.fileSize)} · {meta.label}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-brand-ink/10 text-brand-ink/45 transition hover:border-brand-ink/20 hover:text-brand-ink">
            <X className="h-4 w-4" />
          </button>
        </div>

        <ShareLinkBox
          url={shareUrl(file._id)}
          ttlDays={file.retentionDays ?? FILE_TTL_DAYS}
        />
        <EmailShareForm file={file} />
      </div>
    </div>
  );
};

export default EmailShareModal;
