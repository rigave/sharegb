import { Clock, X } from "lucide-react";
import ShareLinkBox from "./ShareLinkBox";
import FileInfo from "./FileInfo";
import LinkInfo from "./LinkInfo";
import { shareUrl } from "../config";
import { formatDate, getDaysLeft, getTypeMeta } from "../utils/fileMeta";

const ShareResult = ({ share, onDismiss }) => {
  if (!share?.item) return null;

  const { kind, item } = share;
  const isLink = kind === "link";
  const daysLeft = getDaysLeft(item.expiresAt);
  const meta = getTypeMeta(isLink ? "link" : item.fileType);

  return (
    <section className="relative overflow-hidden rounded-2xl border border-brand-ink/5 bg-white p-6 shadow-[0_26px_60px_-40px_rgba(51,49,47,0.45)] sm:p-7">
      <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-brand-violet via-brand-lavender to-brand-yellow" />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-[0.18em] text-brand-violet uppercase">
            Ready to share
          </p>
          <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-brand-ink">
            {isLink ? "Your link is ready" : "Your file is live"}
          </h2>
          <p className="mt-1 text-sm text-brand-ink/55">
            {isLink
              ? `Send this ShareGB link to anyone who should open ${item.host}.`
              : `Send the link below to anyone who needs this ${meta.label.toLowerCase()}.`}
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

      <div className="mt-6">
        {isLink ? (
          <LinkInfo link={item} showDeleteCode />
        ) : (
          <FileInfo file={item} showDeleteCode />
        )}
      </div>

      <p className="mt-4 rounded-xl border border-brand-ink/10 bg-brand-mist/70 px-4 py-3 text-xs leading-relaxed text-brand-ink/60">
        Keep the 4-digit delete code private. It lets you remove this{" "}
        {isLink ? "link" : "file"} before {formatDate(item.expiresAt)}.
      </p>
    </section>
  );
};

export default ShareResult;
