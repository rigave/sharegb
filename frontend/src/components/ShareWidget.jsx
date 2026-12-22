import { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Globe,
  Link2,
  Loader2,
  Sparkles,
  Upload,
  UploadCloud,
} from "lucide-react";
import {
  FILE_TTL_DAYS,
  MAX_FILE_SIZE_BYTES,
  MAX_FILE_SIZE_LABEL,
} from "../config";
import formatFileSize from "../utils/formatFileSize";

const RING_RADIUS = 50;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const ShareWidget = ({
  activeCount,
  totalSize,
  uploading,
  progress,
  sharingLink,
  success,
  error,
  onUpload,
  onShareLink,
}) => {
  const inputRef = useRef(null);
  const [mode, setMode] = useState("file");
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [localError, setLocalError] = useState("");
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");

  const busy = uploading || sharingLink;
  const ringPercent = uploading ? progress : 0;
  const uploadedBytes = selectedFile
    ? Math.round((selectedFile.size * progress) / 100)
    : 0;
  const capacityPercent = Math.min(
    100,
    Math.round(
      ((uploading ? (selectedFile?.size ?? 0) : totalSize) / MAX_FILE_SIZE_BYTES) *
        100,
    ),
  );

  const switchMode = (nextMode) => {
    if (busy || nextMode === mode) return;
    setMode(nextMode);
    setLocalError("");
  };

  const validateAndUpload = (file) => {
    if (!file || uploading) return;

    if (file.size === 0) {
      setSelectedFile(null);
      setLocalError("This file is empty. Choose a file with some content.");
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setSelectedFile(null);
      setLocalError(
        `File is too large. The maximum size is ${MAX_FILE_SIZE_LABEL}.`,
      );
      return;
    }

    setLocalError("");
    setSelectedFile(file);
    onUpload(file);
  };

  const handleFileInput = (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    validateAndUpload(file);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    validateAndUpload(event.dataTransfer.files[0]);
  };

  const handleLinkSubmit = async (event) => {
    event.preventDefault();
    const trimmedUrl = url.trim();

    if (!trimmedUrl) {
      setLocalError("Paste a link to share first.");
      return;
    }

    if (/\s/.test(trimmedUrl)) {
      setLocalError("Links cannot contain spaces.");
      return;
    }

    setLocalError("");
    const ok = await onShareLink({ url: trimmedUrl, title: title.trim() });

    if (ok) {
      setUrl("");
      setTitle("");
    }
  };

  const tabClass = (active) =>
    `flex items-center justify-center gap-2 px-4 py-3.5 text-sm font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-yellow focus-visible:ring-inset ${
      active
        ? "bg-brand-violet text-white"
        : "cursor-pointer bg-brand-ink text-white/85 hover:bg-brand-ink/90"
    }`;

  const primaryButtonClass =
    "inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand-violet px-4 text-sm font-bold text-white shadow-[0_12px_26px_-14px_rgba(102,92,235,0.95)] transition hover:bg-brand-violet-dark focus:ring-4 focus:ring-brand-violet/20 focus:outline-none disabled:cursor-not-allowed disabled:opacity-75";
  const secondaryButtonClass =
    "inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border border-brand-ink/15 bg-white px-4 text-sm font-bold text-brand-ink transition hover:border-brand-ink/30 hover:bg-brand-mist focus:ring-4 focus:ring-brand-ink/5 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50";

  const notices = (
    <>
      {success && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{success}</span>
        </div>
      )}
      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-700">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {localError && (
        <p
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-700">
          {localError}
        </p>
      )}
    </>
  );

  const statsBar = (
    <div className="border-b border-brand-ink/5 px-5 py-4">
      <div className="flex items-center justify-between gap-3 text-xs font-semibold text-brand-ink/70">
        <span>
          {activeCount} active {activeCount === 1 ? "share" : "shares"}
        </span>
        <span>
          {formatFileSize(totalSize)} / {MAX_FILE_SIZE_LABEL} max
        </span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-brand-lavender/20">
        <div
          className="h-full rounded-full bg-brand-violet transition-all duration-300"
          style={{
            width: `${uploading ? Math.max(progress, 2) : Math.min(100, Math.max(capacityPercent, activeCount > 0 ? 4 : 0))}%`,
          }}
        />
      </div>
    </div>
  );

  const fileBody = (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        if (!uploading) setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`px-5 pt-5 pb-5 transition ${
        isDragging ? "bg-brand-lavender/10" : "bg-white"
      }`}>
      {notices}

      <div className="flex flex-col items-center text-center">
        <div className="relative h-36 w-36">
          <svg
            viewBox="0 0 120 120"
            className="h-full w-full -rotate-90"
            aria-hidden="true">
            <circle
              cx="60"
              cy="60"
              r={RING_RADIUS}
              fill="none"
              stroke="#ece8fa"
              strokeWidth="11"
            />
            <circle
              cx="60"
              cy="60"
              r={RING_RADIUS}
              fill="none"
              stroke="#665ceb"
              strokeWidth="11"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={
                RING_CIRCUMFERENCE -
                (RING_CIRCUMFERENCE * ringPercent) / 100
              }
              className="transition-all duration-300"
            />
          </svg>

          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            aria-label="Choose a file to upload"
            className={`absolute inset-4 flex cursor-pointer flex-col items-center justify-center rounded-full transition focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-violet/20 disabled:cursor-default ${
              uploading ? "" : "hover:bg-brand-mist/80"
            }`}>
            {uploading ? (
              <>
                <span className="text-3xl font-extrabold tracking-tight text-brand-ink">
                  {progress}%
                </span>
                <span className="mt-0.5 text-[11px] font-bold tracking-wider text-brand-violet uppercase">
                  {progress >= 100 ? "Finalising" : "Uploading"}
                </span>
              </>
            ) : (
              <>
                <UploadCloud className="h-8 w-8 text-brand-violet" />
                <span className="mt-1.5 text-xs font-bold text-brand-ink/55">
                  Drop file here
                </span>
              </>
            )}
          </button>
        </div>

        <p className="mt-3.5 max-w-full truncate px-2 text-sm font-bold text-brand-ink">
          {selectedFile ? selectedFile.name : "No file selected yet"}
        </p>
        <p className="mt-0.5 text-xs text-brand-ink/50">
          {selectedFile
            ? `${formatFileSize(selectedFile.size)} · ${selectedFile.type || "any file type"}`
            : `Any file type · up to ${MAX_FILE_SIZE_LABEL}`}
        </p>

        <div className="mt-4 grid w-full grid-cols-2 gap-2.5 text-left">
          <div className="rounded-lg border border-brand-ink/10 bg-white px-3.5 py-2.5">
            <p className="text-[10px] font-bold tracking-wider text-brand-ink/45 uppercase">
              Selected file
            </p>
            <p className="mt-0.5 text-sm font-bold text-brand-ink">
              {selectedFile ? formatFileSize(selectedFile.size) : "—"}
            </p>
          </div>
          <div className="rounded-lg border border-brand-ink/10 bg-white px-3.5 py-2.5">
            <p className="text-[10px] font-bold tracking-wider text-brand-ink/45 uppercase">
              Max size
            </p>
            <p className="mt-0.5 text-sm font-bold text-brand-ink">
              {MAX_FILE_SIZE_LABEL}
            </p>
          </div>
        </div>

        <div className="mt-2.5 w-full rounded-lg border border-brand-ink/10 bg-white px-3.5 py-3 text-left">
          <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-brand-ink/45 uppercase">
            <span>Uploaded / Total</span>
            <span>{uploading ? `${progress}%` : "0%"}</span>
          </div>
          <p className="mt-1 text-sm font-bold text-brand-ink">
            {formatFileSize(uploadedBytes)} /{" "}
            {selectedFile ? formatFileSize(selectedFile.size) : "0 B"}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-brand-ink/50">
            {selectedFile
              ? uploading
                ? "Uploading directly to Cloudflare R2 in 64 MB parts"
                : progress >= 100
                  ? "Saved to Cloudflare R2"
                  : "Ready to upload"
              : "Drag & drop a file, or click the circle to choose one"}
          </p>
        </div>
      </div>
    </div>
  );

  const fileFooter = (
    <div className="grid grid-cols-2 gap-3 border-t border-brand-ink/5 bg-brand-mist/60 px-4 py-4">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        className={primaryButtonClass}>
        {uploading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Upload className="h-4 w-4" />
        )}
        {uploading
          ? `Uploading… ${progress}%`
          : selectedFile
            ? "Choose another"
            : "Choose file"}
      </button>
      <button
        type="button"
        onClick={() => switchMode("link")}
        disabled={uploading}
        className={secondaryButtonClass}>
        <Link2 className="h-4 w-4" />
        Share a link
      </button>
    </div>
  );

  const linkBody = (
    <div className="px-5 pt-5 pb-5">
      {notices}

      <div className="flex flex-col items-center text-center">
        <div className="relative flex h-28 w-28 items-center justify-center rounded-full border-[10px] border-brand-lavender/25">
          <div className="absolute inset-2 rounded-full border border-brand-lavender/20" />
          <Link2 className="h-8 w-8 text-brand-violet" />
        </div>
        <p className="mt-3.5 text-sm font-bold text-brand-ink">
          Share any link
        </p>
        <p className="mt-0.5 text-xs text-brand-ink/50">
          Website, drive folder, video — anything with a URL
        </p>
      </div>

      <div className="mt-5 space-y-3 text-left">
        <div>
          <label
            htmlFor="share-url"
            className="mb-1.5 block text-[10px] font-bold tracking-wider text-brand-ink/50 uppercase">
            Destination URL
          </label>
          <div className="relative">
            <Globe className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-brand-violet" />
            <input
              id="share-url"
              type="text"
              inputMode="url"
              autoComplete="url"
              placeholder="https://example.com/my-work"
              value={url}
              onChange={(event) => {
                setUrl(event.target.value);
                if (localError) setLocalError("");
              }}
              className="w-full rounded-lg border border-brand-ink/15 bg-white py-3 pr-3.5 pl-10 text-sm font-medium text-brand-ink placeholder:text-brand-ink/35 focus:border-brand-violet focus:ring-4 focus:ring-brand-violet/10 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="share-title"
            className="mb-1.5 block text-[10px] font-bold tracking-wider text-brand-ink/50 uppercase">
            Title <span className="font-medium normal-case">(optional)</span>
          </label>
          <input
            id="share-title"
            type="text"
            maxLength={120}
            placeholder="My portfolio"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="w-full rounded-lg border border-brand-ink/15 bg-white px-3.5 py-3 text-sm font-medium text-brand-ink placeholder:text-brand-ink/35 focus:border-brand-violet focus:ring-4 focus:ring-brand-violet/10 focus:outline-none"
          />
        </div>
      </div>

      <div className="mt-3 rounded-lg border border-brand-ink/10 bg-white px-3.5 py-3 text-left">
        <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-brand-ink/45 uppercase">
          <span>Auto-delete</span>
          <span>{FILE_TTL_DAYS} days</span>
        </div>
        <p className="mt-1 text-sm font-bold text-brand-ink">
          One short ShareGB link
        </p>
        <p className="mt-0.5 text-xs leading-relaxed text-brand-ink/50">
          Anyone with the link can open it. It is removed automatically after{" "}
          {FILE_TTL_DAYS} days.
        </p>
      </div>
    </div>
  );

  const linkFooter = (
    <div className="grid grid-cols-2 gap-3 border-t border-brand-ink/5 bg-brand-mist/60 px-4 py-4">
      <button
        type="submit"
        disabled={sharingLink}
        className={primaryButtonClass}>
        {sharingLink ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Sparkles className="h-4 w-4 text-brand-yellow" />
        )}
        {sharingLink ? "Creating…" : "Create share link"}
      </button>
      <button
        type="button"
        onClick={() => switchMode("file")}
        disabled={sharingLink}
        className={secondaryButtonClass}>
        <Upload className="h-4 w-4" />
        Upload a file
      </button>
    </div>
  );

  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-[0_30px_70px_-34px_rgba(51,49,47,0.45)] ring-1 ring-brand-ink/5">
      <div className="grid grid-cols-2" role="tablist" aria-label="Share type">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "file"}
          onClick={() => switchMode("file")}
          className={tabClass(mode === "file")}>
          <Upload className="h-4 w-4" />
          Upload file
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "link"}
          onClick={() => switchMode("link")}
          className={tabClass(mode === "link")}>
          <Link2 className="h-4 w-4" />
          Share link
        </button>
      </div>

      {statsBar}

      <input
        ref={inputRef}
        type="file"
        onChange={handleFileInput}
        className="hidden"
        aria-label="Choose any file to share"
      />

      {mode === "file" ? (
        <>
          {fileBody}
          {fileFooter}
        </>
      ) : (
        <form onSubmit={handleLinkSubmit} noValidate>
          {linkBody}
          {linkFooter}
        </form>
      )}
    </div>
  );
};

export default ShareWidget;
