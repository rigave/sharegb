import { formatDate, formatExpiry } from "../utils/fileMeta";

const LinkInfo = ({ link, showDeleteCode = false }) => {
  if (!link) return null;

  const items = [
    { label: "Title", value: link.title },
    { label: "Website", value: link.host },
    { label: "Destination URL", value: link.url, wide: true },
    { label: "Shared", value: formatDate(link.createdAt) },
    {
      label: "Expires",
      value: `${formatDate(link.expiresAt)} · ${formatExpiry(link.expiresAt)}`,
    },
  ];

  if (showDeleteCode && link.deleteCode) {
    items.push({
      label: "Delete code",
      value: link.deleteCode,
      highlight: true,
    });
  }

  return (
    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {items.map((item) => (
        <div
          key={item.label}
          className={`rounded-2xl border px-4 py-3 ${
            item.wide ? "sm:col-span-2" : ""
          } ${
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

export default LinkInfo;
