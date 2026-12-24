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
export const SHARE_API = `${API_ROOT}/share`;

export const APP_URL = (
  import.meta.env.VITE_APP_URL || browserOrigin
).replace(/\/+$/, "");

export const FILE_TTL_DAYS = 7;
export const RETENTION_OPTIONS = [3, 5, 7];
export const DEFAULT_RETENTION_DAYS = 7;
export const RETENTION_DAYS_LABEL = "3, 5, or 7 days";
export const MAX_BATCH_FILES = 100;
export const MAX_FILE_SIZE_GB = 3;
export const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_GB * 1024 * 1024 * 1024;
export const MAX_FILE_SIZE_LABEL = `${MAX_FILE_SIZE_GB} GB`;
export const UPLOAD_CONCURRENCY = 6;

export const shareUrl = (id) => `${APP_URL}/share/${id}`;

export const downloadUrl = (id) => `${API}/download/${id}`;
