import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  Download,
  ExternalLink,
  Link2,
  Share2,
} from "lucide-react";
import BrandLogo from "../components/BrandLogo";
import FileInfo from "../components/FileInfo";
import LinkInfo from "../components/LinkInfo";
import ShareLinkBox from "../components/ShareLinkBox";
import { getSharedItem } from "../services/fileServices";
import { downloadUrl, FILE_TTL_DAYS, shareUrl } from "../config";
import formatFileSize from "../utils/formatFileSize";
import {
  formatExpiry,
  getDaysLeft,
  getExtension,
  getTypeMeta,
} from "../utils/fileMeta";

const SharePage = () => {
  const { id } = useParams();
  const [share, setShare] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;

    const loadShare = async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await getSharedItem(id);
        if (active) setShare(data.data);
      } catch (error) {
        if (active)
          setError({
            message:
              error.response?.data?.message ||
              "This share link is not valid.",
            status: error.response?.status,
          });
      } finally {
        if (active) setLoading(false);
      }
    };

    loadShare();

    return () => {
      active = false;
    };
  }, [id]);

  const content = (() => {
    if (loading) {
      return (
        <div className="flex flex-col items-center px-6 py-20">
          <div className="loader w-8" />
          <p className="mt-6 text-sm font-medium text-brand-ink/50">
            Loading shared item…
          </p>
        </div>
      );
    }

    if (error) {
      return (
        <div className="flex flex-col items-center px-6 py-14 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-yellow text-brand-ink">
            <AlertCircle className="h-8 w-8" />
          </span>
          <h2 className="mt-5 text-2xl font-extrabold tracking-tight text-brand-ink">
            {error.status === 410
              ? "This share link has expired"
              : error.status === 404
                ? "Share link not found"
                : "Share link unavailable"}
          </h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-brand-ink/55">
            {error.message}
            {error.status === 410 &&
              ` Files and links are automatically deleted ${FILE_TTL_DAYS} days after they are shared.`}
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand-violet px-5 py-3 text-sm font-bold text-white shadow-[0_12px_30px_-12px_rgba(102,92,235,0.9)] transition hover:bg-brand-violet-dark">
            <ArrowLeft className="h-4 w-4" />
            Go to ShareGB
          </Link>
        </div>
      );
    }

    if (!share?.item) return null;

    const { kind, item } = share;
    const daysLeft = getDaysLeft(item.expiresAt);
    const expiryPill = (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${
          daysLeft <= 1
            ? "bg-brand-yellow text-brand-ink"
            : "bg-brand-lavender/20 text-brand-violet-dark"
        }`}>
        <Clock className="h-3.5 w-3.5" />
        {formatExpiry(item.expiresAt)}
      </span>
    );

    if (kind === "link") {
      return (
        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-brand-yellow text-brand-ink">
                <Link2 className="h-7 w-7" />
              </div>

              <div className="min-w-0">
                <p className="text-[11px] font-extrabold tracking-[0.18em] text-brand-violet uppercase">
                  Shared link
                </p>
                <h1 className="mt-1 truncate text-2xl font-extrabold tracking-tight text-brand-ink">
                  {item.title}
                </h1>
                <p className="mt-1 truncate text-sm font-medium text-brand-ink/50">
                  {item.host}
                </p>
              </div>
            </div>

            {expiryPill}
          </div>

          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-8 flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-violet px-6 py-4 text-base font-bold text-white shadow-[0_18px_40px_-18px_rgba(102,92,235,0.95)] transition hover:bg-brand-violet-dark sm:text-lg">
            Open link
            <ExternalLink className="h-5 w-5" />
          </a>

          <ShareLinkBox url={shareUrl(item._id)} />

          <div className="mt-6">
            <LinkInfo link={item} />
          </div>

          <p className="mt-5 rounded-xl border border-brand-ink/10 bg-brand-mist/70 px-4 py-3 text-xs leading-relaxed text-brand-ink/60">
            This ShareGB link opens {item.host} in a new tab. It works until{" "}
            {new Date(item.expiresAt).toLocaleString()}
            {daysLeft > 0
              ? ` — ${daysLeft} ${daysLeft === 1 ? "day" : "days"} left.`
              : "."}
          </p>
        </div>
      );
    }

    const meta = getTypeMeta(item.fileType);
    const extension = getExtension(item.fileName).toUpperCase();

    return (
      <div className="p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <div
              className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border ${meta.badge}`}>
              <span className="max-w-full truncate px-1.5 text-sm font-extrabold tracking-tight">
                {extension}
              </span>
            </div>

            <div className="min-w-0">
              <p className="text-[11px] font-extrabold tracking-[0.18em] text-brand-violet uppercase">
                Shared with you
              </p>
              <h1 className="mt-1 truncate text-2xl font-extrabold tracking-tight text-brand-ink">
                {item.fileName}
              </h1>
              <p className="mt-1 text-sm font-medium text-brand-ink/50">
                {meta.label} · {formatFileSize(item.fileSize)}
              </p>
            </div>
          </div>

          {expiryPill}
        </div>

        <a
          href={downloadUrl(item._id)}
          className="mt-8 flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-violet px-6 py-4 text-base font-bold text-white shadow-[0_18px_40px_-18px_rgba(102,92,235,0.95)] transition hover:bg-brand-violet-dark sm:text-lg">
          <Download className="h-5 w-5" />
          Download file
        </a>

        <ShareLinkBox url={shareUrl(item._id)} />

        <div className="mt-6">
          <FileInfo file={item} />
        </div>

        <p className="mt-5 rounded-xl border border-brand-ink/10 bg-brand-mist/70 px-4 py-3 text-xs leading-relaxed text-brand-ink/60">
          This share link works until {new Date(item.expiresAt).toLocaleString()}
          {daysLeft > 0
            ? ` — it has ${daysLeft} ${daysLeft === 1 ? "day" : "days"} left.`
            : "."}
        </p>
      </div>
    );
  })();

  return (
    <div className="app-shell-bg relative flex min-h-screen flex-col items-center overflow-x-hidden px-5 py-6 text-brand-ink sm:px-6">
      <div className="relative w-full max-w-3xl">
        <div className="flex items-center justify-between gap-4">
          <BrandLogo />
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-xl bg-brand-ink px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-brand-violet">
            <Share2 className="h-4 w-4 text-brand-yellow" />
            Share something
          </Link>
        </div>

        <div className="relative mt-6 overflow-hidden rounded-2xl border border-brand-ink/5 bg-white shadow-[0_36px_90px_-50px_rgba(51,49,47,0.6)]">
          <div className="h-1.5 bg-gradient-to-r from-brand-violet via-brand-lavender to-brand-yellow" />
          {content}
        </div>

        <p className="mt-6 text-center text-xs font-medium text-brand-ink/45">
          Secure file sharing on Cloudflare R2. Links expire automatically after{" "}
          {FILE_TTL_DAYS} days.
        </p>
      </div>
    </div>
  );
};

export default SharePage;
