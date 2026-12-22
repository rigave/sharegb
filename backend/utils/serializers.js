/**
 * Prisma returns `id` and `BigInt` file sizes. The existing API contract
 * expects `_id` fields and JSON-safe numbers, so responses are mapped here
 * and sensitive fields are opt-in only.
 */
export const serializeFile = (file, { includeSensitive = false } = {}) => {
  const data = {
    _id: file.id,
    fileName: file.fileName,
    r2Key: file.r2Key,
    status: file.status,
    fileType: file.fileType,
    mimeType: file.mimeType,
    fileSize: Number(file.fileSize),
    expiresAt: file.expiresAt,
    createdAt: file.createdAt,
    updatedAt: file.updatedAt,
  };

  if (includeSensitive) {
    data.deleteCode = file.deleteCode;
    data.uploadId = file.uploadId;
  }

  return data;
};

export const serializeLink = (link, { includeSensitive = false } = {}) => {
  const data = {
    _id: link.id,
    url: link.url,
    title: link.title,
    host: link.host,
    expiresAt: link.expiresAt,
    createdAt: link.createdAt,
    updatedAt: link.updatedAt,
  };

  if (includeSensitive) {
    data.deleteCode = link.deleteCode;
  }

  return data;
};
