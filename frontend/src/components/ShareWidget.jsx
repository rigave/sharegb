import { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Upload,
  UploadCloud,
} from "lucide-react";
import {
  MAX_FILE_SIZE_BYTES,
  MAX_FILE_SIZE_LABEL,
} from "../config";
import formatFileSize from "../utils/formatFileSize";

const RING_RADIUS = 50;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const ShareWidget = ({
  activeCount,
  uploading,
  progress,
  success,
  error,
  onUpload,
}) => {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [localError, setLocalError] = useState("");

  const completed = !uploading && selectedFile && progress >= 100 && !error;
  const ringPercent = uploading ? progress : completed ? 100 : 0;
  const uploadedBytes = selectedFile
    ? Math.round((selectedFile.size * ringPercent) / 100)
    : 0;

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

  const primaryButtonClass =
    "inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand-violet px-4 text-sm font-bold text-white shadow-[0_12px_26px_-14px_rgba(102,92,235,0.95)] transition hover:bg-brand-violet-dark focus:ring-4 focus:ring-brand-violet/20 focus:outline-none disabled:cursor-not-allowed disabled:opacity-75";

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

  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-[0_30px_70px_-34px_rgba(51,49,47,0.45)] ring-1 ring-brand-ink/5">
      <div className="flex items-center justify-between gap-2 bg-brand-violet px-5 py-3.5 text-sm font-bold text-white">
        <span className="inline-flex items-center gap-2">
          <Upload className="h-4 w-4" />
          Upload a large file
        </span>
        <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold">
          Up to {MAX_FILE_SIZE_LABEL}
        </span>
      </div>

      <div className="border-b border-brand-ink/5 px-5 py-4">
        <div className="flex items-center justify-between gap-3 text-xs font-semibold text-brand-ink/70">
          <span>
            {activeCount} active {activeCount === 1 ? "file" : "files"}
          </span>
          <span>Max {MAX_FILE_SIZE_LABEL} per file</span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-brand-lavender/20">
          <div
            className="h-full rounded-full bg-brand-violet transition-all duration-300"
            style={{ width: `${uploading ? Math.max(progress, 2) : 0}%` }}
          />
        </div>
      </div>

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
              ) : completed ? (
                <>
                  <CheckCircle2 className="h-8 w-8 text-emerald-600" />
                  <span className="mt-1 text-[11px] font-bold tracking-wider text-emerald-700 uppercase">
                    Uploaded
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
              <span>{uploading ? `${progress}%` : completed ? "100%" : "0%"}</span>
            </div>
            <p className="mt-1 text-sm font-bold text-brand-ink">
              {formatFileSize(uploadedBytes)} /{" "}
              {selectedFile ? formatFileSize(selectedFile.size) : "0 B"}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-brand-ink/50">
              {selectedFile
                ? uploading
                  ? "Uploading securely in 64 MB parts"
                  : completed
                    ? "Saved securely — deleted automatically after 7 days"
                    : error
                      ? "Not uploaded — fix the issue above and choose the file again"
                      : "Ready to upload"
                : "Drag & drop a file, or click the circle to choose one"}
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-brand-ink/5 bg-brand-mist/60 px-4 py-4">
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
              ? "Choose another file"
              : "Choose a file"}
        </button>
        <p className="mt-2.5 text-center text-[11px] font-medium text-brand-ink/45">
          No account needed · Your files stay private to this browser
        </p>
      </div>

      <input
        ref={inputRef}
        type="file"
        onChange={handleFileInput}
        className="hidden"
        aria-label="Choose any file to share"
      />
    </div>
  );
};

export default ShareWidget;
