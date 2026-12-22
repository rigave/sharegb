import { Clock, X } from "lucide-react";
import ShareLinkBox from "./ShareLinkBox";
import EmailShareForm from "./EmailShareForm";
import FileInfo from "./FileInfo";
import { shareUrl } from "../config";
import { formatDate, getDaysLeft, getTypeMeta } from "../utils/fileMeta";

const ShareResult = ({ share, onDismiss }) => {
  if (!share?.item) return null;

  const { item } = share;
  const daysLeft = getDaysLeft(item.expiresAt);
  const meta = getTypeMeta(item.fileType);

  return (
    <section className="relative overflow-hidden rounded-2xl border border-brand-ink/5 bg-white p-6 shadow-[0_26px_60px_-40px_rgba(51,49,47,0.45)] sm:p-7">
      <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-brand-violet via-brand-lavender to-brand-yellow" />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-[0.18em] text-brand-violet uppercase">
            Upload complete
          </p>
          <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-brand-ink">
            Your file is ready to share
          </h2>
          <p className="mt-1 text-sm text-brand-ink/55">
            Send this {meta.label.toLowerCase()} by email or copy the share link.
            Anyone with the link can download it.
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
              className="cursor-pointer rounded-full border border-brand-ink/10 p-2 text-brand-ink/40 transition hover:border-brand-ink/20 hover:text-brand-ink">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <ShareLinkBox url={shareUrl(item._id)} />

      <EmailShareForm file={item} />

      <div className="mt-6">
        <FileInfo file={item} showDeleteCode />
      </div>

      <p className="mt-4 rounded-xl border border-brand-ink/10 bg-brand-mist/70 px-4 py-3 text-xs leading-relaxed text-brand-ink/60">
        Keep the 4-digit delete code private. It lets you remove this file from
        Cloudflare R2 before it is deleted automatically on{" "}
        {formatDate(item.expiresAt)}.
      </p>
    </section>
  );
};

export default ShareResult;
