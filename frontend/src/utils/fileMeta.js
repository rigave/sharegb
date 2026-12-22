const TYPE_META = {
  image: {
    label: "Image",
    badge: "border-brand-ink/15 bg-brand-yellow/60 text-brand-ink",
  },
  design: {
    label: "Design file",
    badge: "border-brand-lavender/40 bg-brand-lavender/20 text-brand-ink",
  },
  pdf: {
    label: "PDF",
    badge: "border-brand-violet/30 bg-brand-violet/10 text-brand-violet-dark",
  },
  doc: {
    label: "Document",
    badge: "border-brand-violet/20 bg-brand-mist text-brand-violet-dark",
  },
  archive: {
    label: "Archive",
    badge: "border-brand-ink/15 bg-brand-ink/5 text-brand-ink",
  },
  audio: {
    label: "Audio",
    badge: "border-brand-lavender/40 bg-brand-lavender/25 text-brand-ink",
  },
  video: {
    label: "Video",
    badge: "border-brand-violet/30 bg-brand-violet/15 text-brand-violet-dark",
  },
  link: {
    label: "Link",
    badge: "border-brand-violet/30 bg-brand-lavender/20 text-brand-violet-dark",
  },
  other: {
    label: "File",
    badge: "border-brand-ink/15 bg-brand-mist text-brand-ink/70",
  },
};

export const getTypeMeta = (type) => TYPE_META[type] || TYPE_META.other;

export const getExtension = (fileName = "") => {
  const dotIndex = fileName.lastIndexOf(".");
  return dotIndex > 0 ? fileName.slice(dotIndex + 1).toLowerCase() : "FILE";
};

export const getDaysLeft = (expiresAt) => {
  const remaining = new Date(expiresAt).getTime() - Date.now();
  return Math.max(0, Math.ceil(remaining / (24 * 60 * 60 * 1000)));
};

export const isExpired = (expiresAt) => getDaysLeft(expiresAt) === 0;

export const formatDate = (value) => {
  if (!value) return "-";
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

export const formatExpiry = (expiresAt) => {
  const days = getDaysLeft(expiresAt);
  if (days === 0) return "Expired";
  return days === 1 ? "1 day left" : `${days} days left`;
};
