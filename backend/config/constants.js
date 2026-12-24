export const ALLOWED_RETENTION_DAYS = [3, 5, 7];
export const FILE_TTL_DAYS = 7;
// Opaque id for a batch of files uploaded together (used in share links).
export const BATCH_ID_PATTERN =
  /^b_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const MAX_FILE_SIZE_GB = 3;
export const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_GB * 1024 * 1024 * 1024;

// Direct browser -> R2 multipart upload settings.
export const R2_PREFIX = "sharegb";
export const R2_PART_SIZE_BYTES = 64 * 1024 * 1024; // 64 MB per part (48 parts at 3 GB)
export const R2_UPLOAD_URL_TTL_SECONDS = 6 * 60 * 60; // presigned part URLs live for 6 hours
export const PENDING_UPLOAD_TTL_MS = 12 * 60 * 60 * 1000; // abandoned uploads are cleaned after 12 hours
export const DOWNLOAD_URL_TTL_SECONDS = 15 * 60; // presigned download links live for 15 minutes

export const DESIGN_EXTENSIONS = new Set([
  ".psd",
  ".cdr",
  ".ai",
  ".eps",
  ".indd",
  ".xd",
  ".fig",
  ".sketch",
  ".afdesign",
  ".afphoto",
]);

export const ARCHIVE_EXTENSIONS = new Set([
  ".zip",
  ".rar",
  ".7z",
  ".tar",
  ".gz",
  ".bz2",
  ".xz",
]);

export const IMAGE_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".gif",
  ".webp",
  ".bmp",
  ".tif",
  ".tiff",
  ".svg",
  ".heic",
  ".avif",
]);

export const DOC_EXTENSIONS = new Set([
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
  ".txt",
  ".csv",
  ".md",
]);

export const MIME_BY_EXTENSION = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".bmp": "image/bmp",
  ".tif": "image/tiff",
  ".tiff": "image/tiff",
  ".svg": "image/svg+xml",
  ".heic": "image/heic",
  ".avif": "image/avif",
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xls": "application/vnd.ms-excel",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".ppt": "application/vnd.ms-powerpoint",
  ".pptx":
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".txt": "text/plain",
  ".csv": "text/csv",
  ".md": "text/markdown",
  ".psd": "image/vnd.adobe.photoshop",
  ".cdr": "application/cdr",
  ".ai": "application/postscript",
  ".eps": "application/postscript",
  ".indd": "application/x-indesign",
  ".xd": "application/vnd.adobe.xd",
  ".fig": "application/figma",
  ".sketch": "application/sketch",
  ".afdesign": "application/affinity-designer",
  ".afphoto": "application/affinity-photo",
  ".zip": "application/zip",
  ".rar": "application/vnd.rar",
  ".7z": "application/x-7z-compressed",
  ".tar": "application/x-tar",
  ".gz": "application/gzip",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
  ".json": "application/json",
};
