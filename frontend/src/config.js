const browserOrigin =
  typeof window !== "undefined" ? window.location.origin : "http://localhost:5173";

const normalizeApiRoot = (value) => {
  let root = String(value || "http://localhost:5000/api")
    .trim()
    .replace(/\/+$/, "");

  // Backwards compatibility: older env files pointed at /api/files directly.
  if (root.endsWith("/api/files")) {
    root = root.slice(0, -"/files".length);
  }

  return root;
};

export const API_ROOT = normalizeApiRoot(import.meta.env.VITE_API_URL);

export const API = `${API_ROOT}/files`;
export const LINKS_API = `${API_ROOT}/links`;
export const SHARE_API = `${API_ROOT}/share`;

export const APP_URL = (
  import.meta.env.VITE_APP_URL || browserOrigin
).replace(/\/+$/, "");

export const FILE_TTL_DAYS = 7;
export const MAX_FILE_SIZE_GB = 3;
export const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_GB * 1024 * 1024 * 1024;
export const MAX_FILE_SIZE_LABEL = `${MAX_FILE_SIZE_GB} GB`;
export const UPLOAD_CONCURRENCY = 3;

export const shareUrl = (id) => `${APP_URL}/share/${id}`;

export const downloadUrl = (id) => `${API}/download/${id}`;
