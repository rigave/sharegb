/**
 * Prisma returns `id` and `BigInt` file sizes. The existing API contract
 * expects `_id` fields and JSON-safe numbers, so responses are mapped here
 * and sensitive fields are opt-in only.
 */
export const serializeFile = (file, { includeSensitive = false } = {}) => {
  const data = {
    _id: file.id,
    fileName: file.fileName,
    status: file.status,
    fileType: file.fileType,
    mimeType: file.mimeType,
    fileSize: Number(file.fileSize),
    retentionDays: file.retentionDays ?? 7,
    relativePath: file.relativePath ?? null,
    batchId: file.batchId ?? null,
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
