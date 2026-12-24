import { Check, Copy, Link2 } from "lucide-react";
import useCopy from "../hooks/useCopy";
import { FILE_TTL_DAYS } from "../config";

const ShareLinkBox = ({ url, ttlDays = FILE_TTL_DAYS, fileCount = 1 }) => {
  const { copied, failed, copy } = useCopy();
  const isBatch = fileCount > 1;

  return (
    <div className="mt-6">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-yellow text-brand-ink">
          <Link2 className="h-4 w-4" />
        </span>
        <p className="text-sm font-bold text-brand-ink">Your ShareGB link</p>
        {isBatch && (
          <span className="rounded-full bg-brand-yellow/70 px-2.5 py-1 text-[11px] font-bold text-brand-ink">
            All {fileCount} files
          </span>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          readOnly
          value={url}
          onFocus={(event) => event.target.select()}
          aria-label="Share link"
          className="min-h-12 min-w-0 flex-1 rounded-xl border border-brand-ink/15 bg-brand-mist/70 px-4 py-3 font-mono text-base text-brand-ink focus:border-brand-violet focus:ring-4 focus:ring-brand-violet/10 focus:outline-none sm:text-sm"
        />

        <button
          type="button"
          onClick={() => copy(url)}
          className={`inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white transition ${
            copied
              ? "bg-emerald-600"
              : failed
                ? "bg-red-500"
                : "bg-brand-violet hover:bg-brand-violet-dark"
          }`}>
          {copied ? (
            <Check className="h-4 w-4" />
          ) : (
            <Copy className="h-4 w-4" />
          )}
          {copied ? "Copied!" : failed ? "Copy failed" : "Copy link"}
        </button>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-brand-ink/50">
        {isBatch
          ? `Anyone with this one link can view and download all ${fileCount} files. Each file is stored securely and deleted automatically after ${ttlDays} days.`
          : `Anyone with this link can download the file. The file is stored securely and deleted automatically after ${ttlDays} days.`}
      </p>
    </div>
  );
};

export default ShareLinkBox;
