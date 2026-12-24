import formatFileSize from "../utils/formatFileSize";
import { formatDate, formatExpiry, getTypeMeta } from "../utils/fileMeta";

const FileInfo = ({ file, showDeleteCode = false }) => {
  if (!file) return null;

  const items = [
    { label: "File name", value: file.fileName },
    ...(file.relativePath
      ? [{ label: "Folder path", value: file.relativePath }]
      : []),
    { label: "MIME type", value: file.mimeType || "application/octet-stream" },
    { label: "File size", value: formatFileSize(file.fileSize) },
    {
      label: "File type",
      value: getTypeMeta(file.fileType).label,
    },
    { label: "Uploaded", value: formatDate(file.createdAt) },
    {
      label: "Expires",
      value: `${formatDate(file.expiresAt)} · ${formatExpiry(file.expiresAt)}`,
    },
  ];

  if (showDeleteCode && file.deleteCode) {
    items.push({
      label: "Delete code",
      value: file.deleteCode,
      highlight: true,
    });
  }

  return (
    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {items.map((item) => (
        <div
          key={item.label}
          className={`min-w-0 rounded-2xl border px-4 py-3 ${
            item.highlight
              ? "border-brand-ink/10 bg-brand-yellow/50"
              : "border-brand-ink/10 bg-brand-mist/70"
          }`}>
          <dt className="text-[11px] font-bold tracking-wider text-brand-ink/45 uppercase">
            {item.label}
          </dt>
          <dd
            className={`mt-1 break-all text-sm ${
              item.highlight
                ? "font-mono text-base font-extrabold tracking-[0.25em] text-brand-ink"
                : "font-semibold text-brand-ink"
            }`}>
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
};

export default FileInfo;
