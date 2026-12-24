import { useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  Files,
  FolderOpen,
  FolderUp,
  Info,
  Loader2,
  RotateCcw,
  Upload,
  UploadCloud,
  X,
} from "lucide-react";
import {
  DEFAULT_RETENTION_DAYS,
  MAX_BATCH_FILES,
  MAX_FILE_SIZE_BYTES,
  MAX_FILE_SIZE_LABEL,
  RETENTION_OPTIONS,
} from "../config";
import formatFileSize from "../utils/formatFileSize";

const RING_RADIUS = 50;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const STATUS_META = {
  queued: { label: "Queued", icon: Clock, className: "text-brand-ink/45" },
  uploading: {
    label: "Uploading",
    icon: Loader2,
    className: "text-brand-violet",
  },
  completed: {
    label: "Uploaded",
    icon: CheckCircle2,
    className: "text-emerald-600",
  },
  error: { label: "Failed", icon: AlertCircle, className: "text-red-500" },
  cancelled: { label: "Cancelled", icon: Ban, className: "text-amber-600" },
};

const getFolderPath = (file) => {
  const rawPath = String(file.webkitRelativePath || "")
    .replace(/\\/g, "/")
    .replace(/^\/+/, "");
  return rawPath.includes("/") ? rawPath : null;
};

const readEntry = (entry) =>
  new Promise((resolve) => {
    if (!entry) {
      resolve([]);
      return;
    }

    if (entry.isFile) {
      entry.file(
        (file) => {
          const rawPath = String(entry.fullPath || file.name)
            .replace(/\\/g, "/")
            .replace(/^\/+/, "");
          resolve([
            {
              file,
              relativePath: rawPath.includes("/") ? rawPath : null,
            },
          ]);
        },
        () => resolve([]),
      );
      return;
    }

    if (!entry.isDirectory) {
      resolve([]);
      return;
    }

    const reader = entry.createReader();
    const children = [];

    const readNext = () => {
      reader.readEntries(
        (batch) => {
          if (batch.length === 0) {
            Promise.all(children.map(readEntry)).then((nested) =>
              resolve(nested.flat()),
            );
            return;
          }
          children.push(...batch);
          readNext();
        },
        () => resolve([]),
      );
    };

    readNext();
  });

const ShareWidget = ({
  activeCount,
  uploading,
  progress,
  success,
  error,
  onUpload,
  jobs = [],
  currentJob = null,
  onCancelJob,
  onCancelAll,
  onRetryJob,
  onRetryFailed,
  onClearFinished,
}) => {
  const fileInputRef = useRef(null);
  const folderInputRef = useRef(null);
  const dragDepthRef = useRef(0);
  const [mode, setMode] = useState("files");
  const [retentionDays, setRetentionDays] = useState(DEFAULT_RETENTION_DAYS);
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState("");
  const [localNotice, setLocalNotice] = useState("");

  const totalJobs = jobs.length;
  const completedJobs = jobs.filter((job) => job.status === "completed").length;
  const failedJobs = jobs.filter((job) => job.status === "error").length;
  const cancelledJobs = jobs.filter(
    (job) => job.status === "cancelled",
  ).length;
  const retryableJobs = failedJobs + cancelledJobs;
  const allCompleted = totalJobs > 0 && completedJobs === totalJobs;
  const totalBatchSize = jobs.reduce((sum, job) => sum + job.size, 0);
  const uploadedBatchBytes = jobs.reduce((sum, job) => {
    if (job.status === "completed") return sum + job.size;
    if (job.status === "uploading") {
      return sum + Math.round((job.size * job.progress) / 100);
    }
    return sum;
  }, 0);

  const ringPercent = uploading
    ? Math.max(progress, 2)
    : totalJobs > 0
      ? progress
      : 0;
  const progressBarPercent = uploading
    ? Math.max(progress, 2)
    : totalJobs > 0
      ? progress
      : 0;

  const queueEntries = (rawEntries, { fromFolder = false } = {}) => {
    setLocalError("");
    setLocalNotice("");

    if (rawEntries.length === 0) {
      setLocalError(
        fromFolder
          ? "No files were found in that folder."
          : "Choose at least one file to upload.",
      );
      return;
    }

    const valid = [];
    let emptyCount = 0;
    let oversizedCount = 0;

    for (const entry of rawEntries) {
      if (!entry?.file) continue;
      if (entry.file.size === 0) {
        emptyCount += 1;
        continue;
      }
      if (entry.file.size > MAX_FILE_SIZE_BYTES) {
        oversizedCount += 1;
        continue;
      }
      valid.push(entry);
    }

    if (valid.length === 0) {
      if (emptyCount > 0 && oversizedCount === 0) {
        setLocalError(
          rawEntries.length === 1
            ? "This file is empty. Choose a file with some content."
            : "The selected files are empty. Choose files with some content.",
        );
      } else if (oversizedCount > 0 && emptyCount === 0) {
        setLocalError(
          rawEntries.length === 1
            ? `File is too large. The maximum size is ${MAX_FILE_SIZE_LABEL}.`
            : `Files are too large. The maximum size is ${MAX_FILE_SIZE_LABEL} per file.`,
        );
      } else {
        setLocalError(
          `No files could be added. Files must be non-empty and at most ${MAX_FILE_SIZE_LABEL}.`,
        );
      }
      return;
    }

    const limited = valid.slice(0, MAX_BATCH_FILES);
    const overLimitCount = valid.length - limited.length;
    const notices = [];

    if (emptyCount > 0) {
      notices.push(
        `${emptyCount} empty file${emptyCount === 1 ? "" : "s"} skipped`,
      );
    }
    if (oversizedCount > 0) {
      notices.push(
        `${oversizedCount} file${oversizedCount === 1 ? "" : "s"} over ${MAX_FILE_SIZE_LABEL} skipped`,
      );
    }
    if (overLimitCount > 0) {
      notices.push(`only the first ${MAX_BATCH_FILES} files were added`);
    }

    if (notices.length > 0) {
      const text = `${notices.join(" · ")}.`;
      setLocalNotice(text.charAt(0).toUpperCase() + text.slice(1));
    }

    onUpload?.(limited, { retentionDays });
  };

  const openPicker = () => {
    if (uploading) return;
    const input = mode === "folder" ? folderInputRef : fileInputRef;
    input.current?.click();
  };

  const handleFileInput = (event) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (uploading) return;
    queueEntries(
      files.map((file) => ({ file, relativePath: null })),
      { fromFolder: false },
    );
  };

  const handleFolderInput = (event) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (uploading) return;
    queueEntries(
      files.map((file) => ({ file, relativePath: getFolderPath(file) })),
      { fromFolder: true },
    );
  };

  const handleDragEnter = (event) => {
    event.preventDefault();
    if (uploading) return;
    dragDepthRef.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    if (!uploading && event.dataTransfer) {
      event.dataTransfer.dropEffect = "copy";
    }
  };

  const handleDragLeave = (event) => {
    event.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setIsDragging(false);
  };

  const handleDrop = async (event) => {
    event.preventDefault();
    dragDepthRef.current = 0;
    setIsDragging(false);
    if (uploading) return;

    const dataTransfer = event.dataTransfer;
    if (!dataTransfer) return;

    const items = Array.from(dataTransfer.items ?? []);
    const entries = items
      .map((item) =>
        typeof item.webkitGetAsEntry === "function"
          ? item.webkitGetAsEntry()
          : null,
      )
      .filter(Boolean);

    if (entries.some((entry) => entry.isDirectory)) {
      const collected = (await Promise.all(entries.map(readEntry))).flat();
      queueEntries(collected, { fromFolder: true });
      return;
    }

    const droppedFiles = Array.from(dataTransfer.files ?? []);
    queueEntries(
      droppedFiles.map((file) => ({
        file,
        relativePath: mode === "folder" ? getFolderPath(file) : null,
      })),
      { fromFolder: mode === "folder" },
    );
  };

  const primaryButtonClass =
    "inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand-violet px-4 text-sm font-bold text-white shadow-[0_12px_26px_-14px_rgba(102,92,235,0.95)] transition hover:bg-brand-violet-dark focus:ring-4 focus:ring-brand-violet/20 focus:outline-none disabled:cursor-not-allowed disabled:opacity-75";

  const modeOptions = [
    { id: "files", label: "Files", icon: Files },
    { id: "folder", label: "Folder", icon: FolderUp },
  ];

  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-[0_30px_70px_-34px_rgba(51,49,47,0.45)] ring-1 ring-brand-ink/5">
      <div className="flex items-center justify-between gap-2 bg-brand-violet px-5 py-3.5 text-sm font-bold text-white">
        <span className="inline-flex items-center gap-2">
          <Upload className="h-4 w-4" />
          Upload files or a folder
        </span>
        <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold">
          Up to {MAX_FILE_SIZE_LABEL} each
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
            style={{ width: `${progressBarPercent}%` }}
          />
        </div>
      </div>

      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`px-5 pt-5 pb-5 transition ${
          isDragging ? "bg-brand-lavender/10" : "bg-white"
        }`}>
        <div aria-live="polite">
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
          {localNotice && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-semibold text-amber-800">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{localNotice}</span>
            </div>
          )}
          {localError && (
            <p
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-700">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{localError}</span>
            </p>
          )}
        </div>

        <div className="flex flex-col items-center text-center">
          <div
            role="tablist"
            aria-label="Upload type"
            className="mx-auto mb-4 grid w-full max-w-xs grid-cols-2 gap-1 rounded-xl border border-brand-ink/10 bg-brand-mist/70 p-1">
            {modeOptions.map(({ id, label, icon: Icon }) => {
              const selected = mode === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  disabled={uploading}
                  onClick={() => {
                    setMode(id);
                    setLocalError("");
                    setLocalNotice("");
                  }}
                  className={`inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-violet/20 disabled:cursor-not-allowed disabled:opacity-60 ${
                    selected
                      ? "bg-white text-brand-ink shadow-sm ring-1 ring-brand-ink/5"
                      : "text-brand-ink/50 hover:text-brand-ink"
                  }`}>
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              );
            })}
          </div>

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
              onClick={openPicker}
              disabled={uploading}
              aria-label={
                mode === "folder"
                  ? "Choose a folder to upload"
                  : "Choose files to upload"
              }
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
              ) : allCompleted ? (
                <>
                  <CheckCircle2 className="h-8 w-8 text-emerald-600" />
                  <span className="mt-1 text-[11px] font-bold tracking-wider text-emerald-700 uppercase">
                    Uploaded
                  </span>
                </>
              ) : totalJobs > 0 && progress > 0 ? (
                <>
                  <span className="text-3xl font-extrabold tracking-tight text-brand-ink">
                    {progress}%
                  </span>
                  <span className="mt-0.5 text-[11px] font-bold tracking-wider text-brand-violet uppercase">
                    Uploaded
                  </span>
                </>
              ) : (
                <>
                  <UploadCloud className="h-8 w-8 text-brand-violet" />
                  <span className="mt-1.5 px-2 text-xs leading-tight font-bold text-brand-ink/55">
                    {mode === "folder" ? "Drop folder here" : "Drop files here"}
                  </span>
                </>
              )}
            </button>
          </div>

          <p
            title={
              uploading
                ? currentJob?.relativePath || currentJob?.name
                : undefined
            }
            className="mt-3.5 max-w-full truncate px-2 text-sm font-bold text-brand-ink">
            {uploading
              ? currentJob
                ? `Uploading ${currentJob.relativePath || currentJob.name}`
                : "Preparing upload…"
              : totalJobs > 0
                ? allCompleted
                  ? `${completedJobs} ${completedJobs === 1 ? "file" : "files"} uploaded`
                  : `${completedJobs} of ${totalJobs} files uploaded`
                : mode === "folder"
                  ? "No folder selected yet"
                  : "No files selected yet"}
          </p>
          <p className="mt-0.5 px-2 text-xs text-brand-ink/50">
            {uploading
              ? `File ${Math.min(completedJobs + 1, totalJobs)} of ${totalJobs} · ${formatFileSize(uploadedBatchBytes)} of ${formatFileSize(totalBatchSize)}`
              : totalJobs > 0
                ? `${totalJobs} ${totalJobs === 1 ? "file" : "files"} in this batch · ${formatFileSize(totalBatchSize)} total`
                : `Any file type · up to ${MAX_FILE_SIZE_LABEL} each`}
          </p>

          <div className="mt-4 grid w-full grid-cols-2 gap-2.5 text-left">
            <div className="rounded-lg border border-brand-ink/10 bg-white px-3.5 py-2.5">
              <p className="text-[10px] font-bold tracking-wider text-brand-ink/45 uppercase">
                Batch progress
              </p>
              <p className="mt-0.5 text-sm font-bold text-brand-ink">
                {totalJobs > 0
                  ? `${completedJobs}/${totalJobs} uploaded`
                  : "—"}
              </p>
            </div>
            <div className="rounded-lg border border-brand-ink/10 bg-white px-3.5 py-2.5">
              <p className="text-[10px] font-bold tracking-wider text-brand-ink/45 uppercase">
                Max size
              </p>
              <p className="mt-0.5 text-sm font-bold text-brand-ink">
                {MAX_FILE_SIZE_LABEL} / file
              </p>
            </div>
          </div>

          <div className="mt-2.5 w-full rounded-lg border border-brand-ink/10 bg-white px-3.5 py-3 text-left">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold tracking-wider text-brand-ink/45 uppercase">
                Delete files after
              </span>
              <span className="text-[11px] font-semibold text-brand-ink/45">
                New uploads
              </span>
            </div>
            <div
              role="radiogroup"
              aria-label="Days until files are deleted"
              className="mt-2 grid grid-cols-3 gap-1.5">
              {RETENTION_OPTIONS.map((days) => {
                const selected = retentionDays === days;
                return (
                  <button
                    key={days}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={uploading}
                    onClick={() => setRetentionDays(days)}
                    className={`min-h-10 cursor-pointer rounded-lg border px-2 py-2 text-xs font-bold transition focus:ring-4 focus:ring-brand-violet/20 focus:outline-none disabled:cursor-not-allowed disabled:opacity-55 ${
                      selected
                        ? "border-brand-violet bg-brand-violet text-white shadow-[0_8px_18px_-12px_rgba(102,92,235,0.9)]"
                        : "border-brand-ink/10 bg-white text-brand-ink/65 hover:border-brand-violet/40 hover:text-brand-ink"
                    }`}>
                    {days} days
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-brand-ink/45">
              Uploaded files are permanently deleted after {retentionDays}{" "}
              days.
            </p>
          </div>

          <div className="mt-2.5 w-full rounded-lg border border-brand-ink/10 bg-white px-3.5 py-3 text-left">
            <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-brand-ink/45 uppercase">
              <span>Uploaded / Total</span>
              <span>{totalJobs > 0 ? `${progress}%` : "0%"}</span>
            </div>
            <p className="mt-1 text-sm font-bold text-brand-ink">
              {formatFileSize(uploadedBatchBytes)} /{" "}
              {formatFileSize(totalBatchSize)}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-brand-ink/50">
              {uploading
                ? "Uploading securely in 64 MB parts — cancel any time"
                : totalJobs > 0
                  ? retryableJobs > 0
                    ? "Some files need attention — retry them below"
                    : allCompleted
                      ? `Saved securely — deleted automatically after ${retentionDays} days`
                      : "Ready to upload"
                  : "Drag & drop files or a folder, or use the buttons below"}
            </p>
          </div>

          {totalJobs > 0 && (
            <div className="mt-3 w-full overflow-hidden rounded-lg border border-brand-ink/10 bg-white text-left">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-ink/10 bg-brand-mist/70 px-3.5 py-2.5">
                <span className="text-[10px] font-bold tracking-wider text-brand-ink/50 uppercase">
                  Upload queue · {completedJobs}/{totalJobs} done
                </span>
                <div className="flex items-center gap-1">
                  {uploading ? (
                    <button
                      type="button"
                      onClick={onCancelAll}
                      className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold text-red-600 transition hover:bg-red-50">
                      <X className="h-3.5 w-3.5" />
                      Cancel all
                    </button>
                  ) : (
                    <>
                      {retryableJobs > 0 && (
                        <button
                          type="button"
                          onClick={onRetryFailed}
                          className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold text-brand-violet transition hover:bg-brand-violet/10">
                          <RotateCcw className="h-3.5 w-3.5" />
                          Retry failed ({retryableJobs})
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onClearFinished}
                        className="inline-flex min-h-8 cursor-pointer items-center rounded-md px-2 py-1 text-[11px] font-bold text-brand-ink/50 transition hover:bg-brand-mist hover:text-brand-ink">
                        Clear list
                      </button>
                    </>
                  )}
                </div>
              </div>

              <ul className="max-h-64 divide-y divide-brand-ink/5 overflow-y-auto overscroll-contain">
                {jobs.map((job) => {
                  const status = STATUS_META[job.status] ?? STATUS_META.queued;
                  const StatusIcon = status.icon;
                  const canCancel =
                    job.status === "queued" || job.status === "uploading";
                  const canRetry =
                    job.status === "error" || job.status === "cancelled";

                  return (
                    <li
                      key={job.id}
                      className="flex items-start gap-2.5 px-3.5 py-2.5">
                      <StatusIcon
                        className={`mt-0.5 h-4 w-4 shrink-0 ${status.className} ${
                          job.status === "uploading" ? "animate-spin" : ""
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <p
                          className="truncate text-xs font-bold text-brand-ink"
                          title={job.name}>
                          {job.name}
                        </p>
                        {job.relativePath && (
                          <p
                            className="mt-0.5 flex items-center gap-1 text-[10px] font-medium text-brand-ink/45"
                            title={job.relativePath}>
                            <FolderOpen className="h-3 w-3 shrink-0" />
                            <span className="truncate">{job.relativePath}</span>
                          </p>
                        )}
                        <p
                          className={`mt-0.5 text-[11px] font-semibold ${
                            job.status === "error"
                              ? "text-red-600"
                              : "text-brand-ink/50"
                          }`}>
                          {job.status === "uploading"
                            ? `Uploading ${job.progress}%`
                            : job.status === "error"
                              ? job.error || "Upload failed"
                              : job.status === "cancelled"
                                ? job.error || "Upload cancelled"
                                : `${status.label} · ${formatFileSize(job.size)}`}
                        </p>
                        {job.status === "uploading" && (
                          <div
                            role="progressbar"
                            aria-label={`Upload progress for ${job.name}`}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={job.progress}
                            className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-brand-lavender/20">
                            <div
                              className="h-full rounded-full bg-brand-violet transition-all duration-300"
                              style={{ width: `${job.progress}%` }}
                            />
                          </div>
                        )}
                      </div>

                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => onCancelJob?.(job.id)}
                          aria-label={`Cancel upload of ${job.name}`}
                          className="inline-flex min-h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-brand-ink/10 px-2 py-1 text-[11px] font-bold text-brand-ink/60 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600">
                          <X className="h-3.5 w-3.5" />
                          Cancel
                        </button>
                      )}
                      {canRetry && (
                        <button
                          type="button"
                          onClick={() => onRetryJob?.(job.id)}
                          aria-label={`Retry upload of ${job.name}`}
                          className="inline-flex min-h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-brand-violet/25 bg-brand-violet/5 px-2 py-1 text-[11px] font-bold text-brand-violet-dark transition hover:bg-brand-violet hover:text-white">
                          <RotateCcw className="h-3.5 w-3.5" />
                          Retry
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-brand-ink/5 bg-brand-mist/60 px-4 py-4">
        {uploading ? (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button type="button" disabled className={primaryButtonClass}>
              <Loader2 className="h-4 w-4 animate-spin" />
              {totalJobs > 1
                ? `Uploading ${Math.min(completedJobs + 1, totalJobs)} of ${totalJobs}…`
                : `Uploading… ${progress}%`}
            </button>
            <button
              type="button"
              onClick={onCancelAll}
              className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-red-200 bg-white px-4 text-sm font-bold text-red-600 transition hover:border-red-300 hover:bg-red-50 focus:ring-4 focus:ring-red-500/10 focus:outline-none">
              <X className="h-4 w-4" />
              Cancel upload
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={openPicker}
              disabled={uploading}
              className={primaryButtonClass}>
              <Upload className="h-4 w-4" />
              {totalJobs > 0
                ? mode === "folder"
                  ? "Choose another folder"
                  : "Choose more files"
                : mode === "folder"
                  ? "Choose a folder"
                  : "Choose files"}
            </button>
            {retryableJobs > 0 && (
              <button
                type="button"
                onClick={onRetryFailed}
                className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-brand-violet/30 bg-white px-4 text-sm font-bold text-brand-violet-dark transition hover:bg-brand-violet hover:text-white focus:ring-4 focus:ring-brand-violet/15 focus:outline-none">
                <RotateCcw className="h-4 w-4" />
                Retry failed upload{retryableJobs === 1 ? "" : "s"} (
                {retryableJobs})
              </button>
            )}
          </div>
        )}
        <p className="mt-2.5 text-center text-[11px] font-medium text-brand-ink/45">
          No account needed · Your files stay private to this browser
        </p>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        onChange={handleFileInput}
        className="hidden"
        aria-label="Choose files to share"
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        webkitdirectory=""
        directory=""
        onChange={handleFolderInput}
        className="hidden"
        aria-label="Choose a folder to share"
      />
    </div>
  );
};

export default ShareWidget;
