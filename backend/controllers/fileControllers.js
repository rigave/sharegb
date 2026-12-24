import path from "node:path";
import crypto from "node:crypto";
import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  ListPartsCommand,
  UploadPartCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import prisma from "./../config/prisma.js";
import { getR2Bucket, getR2Client } from "./../config/r2.js";
import catchAsync from "./../middlewares/catchAsync.js";
import AppError from "./../middlewares/appError.js";
import { serializeFile } from "./../utils/serializers.js";
import { assertFileOwner, getOwnerHash } from "./../utils/owner.js";
import {
  assertEmailConfigured,
  assertEmailRateLimit,
  cleanEmailMessage,
  getFrontendBaseUrl,
  parseRecipients,
  sendBatchShareEmail,
  sendFileShareEmail,
} from "./../services/emailService.js";
import {
  ALLOWED_RETENTION_DAYS,
  ARCHIVE_EXTENSIONS,
  BATCH_ID_PATTERN,
  DESIGN_EXTENSIONS,
  DOC_EXTENSIONS,
  DOWNLOAD_URL_TTL_SECONDS,
  FILE_TTL_DAYS,
  IMAGE_EXTENSIONS,
  MIME_BY_EXTENSION,
  MAX_FILE_SIZE_BYTES,
  MAX_FILE_SIZE_GB,
  PENDING_UPLOAD_TTL_MS,
  R2_PART_SIZE_BYTES,
  R2_PREFIX,
  R2_UPLOAD_URL_TTL_SECONDS,
} from "./../config/constants.js";

const MAX_FILE_NAME_LENGTH = 255;
const MAX_RELATIVE_PATH_LENGTH = 500;

const parseRetentionDays = (value) => {
  if (value === undefined || value === null || value === "") {
    return FILE_TTL_DAYS;
  }

  const days = Number(value);

  if (!ALLOWED_RETENTION_DAYS.includes(days)) {
    throw new AppError(
      `Files can be set to auto-delete after ${ALLOWED_RETENTION_DAYS.slice(0, -1).join(", ")}, or ${ALLOWED_RETENTION_DAYS.at(-1)} days.`,
      400,
    );
  }

  return days;
};

/**
 * Folder uploads keep their original relative path for display. Storage keys
 * stay random, so this is metadata only and never used to build an R2 key.
 */
const cleanRelativePath = (value) => {
  if (typeof value !== "string") return null;

  const segments = value
    .replace(/\\/g, "/")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .split("/")
    .map((segment) => segment.trim())
    .filter(Boolean);

  if (segments.length < 2) return null;
  if (segments.some((segment) => segment === "." || segment === "..")) {
    return null;
  }

  return segments.join("/").slice(0, MAX_RELATIVE_PATH_LENGTH);
};

const getFileType = (extension, mimetype) => {
  if (DESIGN_EXTENSIONS.has(extension)) return "design";
  if (ARCHIVE_EXTENSIONS.has(extension)) return "archive";
  if (extension === ".pdf") return "pdf";
  if (DOC_EXTENSIONS.has(extension)) return "doc";
  if (IMAGE_EXTENSIONS.has(extension) || mimetype.startsWith("image/"))
    return "image";
  if (mimetype.startsWith("audio/")) return "audio";
  if (mimetype.startsWith("video/")) return "video";
  return "other";
};

const cleanFileName = (value) => {
  const base = String(value ?? "")
    .replace(/^.*[\\/]/, "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, MAX_FILE_NAME_LENGTH);

  return base || "file";
};

const cleanMimeType = (value, extension) => {
  if (MIME_BY_EXTENSION[extension]) return MIME_BY_EXTENSION[extension];

  const candidate = String(value ?? "").trim().toLowerCase();
  if (/^[\w.+-]+\/[\w.+-]+$/.test(candidate) && candidate.length <= 127) {
    return candidate;
  }

  return "application/octet-stream";
};

const getSafeExtension = (fileName) => {
  const extension = path.extname(fileName).toLowerCase();
  return /^\.[a-z0-9]{1,12}$/.test(extension) ? extension : "";
};

const storageError = (action, error) => {
  if (error instanceof AppError) return error;

  console.error(`File storage ${action} failed:`, error);

  if (error?.name === "NoSuchUpload") {
    return new AppError(
      "This upload session has expired. Please upload the file again.",
      410,
    );
  }

  return new AppError(`We could not finish the ${action}. Please try again.`, 502);
};

const findFile = async (id) => {
  if (typeof id !== "string" || !id) return null;
  return prisma.file.findUnique({ where: { id } });
};

const findReadyFile = async (id) => {
  const file = await findFile(id);
  if (!file || file.status !== "ready") return null;
  return file;
};

const assertNotExpired = (file) => {
  if (file.expiresAt.getTime() <= Date.now()) {
    throw new AppError("This share link has expired.", 410);
  }
};

const expectedPartCount = (fileSize) =>
  Math.max(1, Math.ceil(Number(fileSize) / R2_PART_SIZE_BYTES));

const newBatchId = () => `b_${crypto.randomUUID()}`;

/**
 * Files in one upload batch share a batchId so a single share link opens all
 * of them. The first upload creates a fresh id; later files may join it only
 * when the same browser owner already owns a file in that batch. This keeps a
 * leaked public batch link from being used to inject files into the batch.
 */
const resolveBatchId = async (requestedBatchId, ownerHash) => {
  if (
    !ownerHash ||
    typeof requestedBatchId !== "string" ||
    !BATCH_ID_PATTERN.test(requestedBatchId)
  ) {
    return newBatchId();
  }

  const normalized = requestedBatchId.toLowerCase();
  const existing = await prisma.file.findFirst({
    where: { batchId: normalized, ownerHash },
    select: { id: true },
  });

  return existing ? normalized : newBatchId();
};

export const initiateUpload = catchAsync(async (req, res) => {
  const {
    fileName,
    fileSize,
    mimeType,
    retentionDays,
    relativePath,
    batchId: requestedBatchId,
  } = req.body ?? {};

  const size = Number(fileSize);

  if (!Number.isFinite(size) || !Number.isInteger(size) || size <= 0) {
    throw new AppError("File is empty or has an invalid size.", 400);
  }

  if (size > MAX_FILE_SIZE_BYTES) {
    throw new AppError(
      `File is too large! Maximum size is ${MAX_FILE_SIZE_GB}GB.`,
      400,
    );
  }

  const ttlDays = parseRetentionDays(retentionDays);
  const originalName = cleanFileName(fileName);
  const extension = getSafeExtension(originalName);
  const normalizedMimeType = cleanMimeType(mimeType, extension);
  const fileType = getFileType(extension, normalizedMimeType);
  const folderPath = cleanRelativePath(relativePath);
  const client = getR2Client();
  const bucket = getR2Bucket();
  const key = `${R2_PREFIX}/${crypto.randomUUID()}${extension}`;
  const partCount = expectedPartCount(size);
  const deleteCode = Math.floor(1000 + Math.random() * 9000).toString();
  const ownerHash = getOwnerHash(req);
  const batchId = await resolveBatchId(requestedBatchId, ownerHash);

  let uploadId;

  try {
    const created = await client.send(
      new CreateMultipartUploadCommand({
        Bucket: bucket,
        Key: key,
        ContentType: normalizedMimeType,
      }),
    );

    uploadId = created.UploadId;

    if (!uploadId) {
      throw new Error("R2 did not return a multipart upload id.");
    }

    const file = await prisma.file.create({
      data: {
        fileName: originalName,
        r2Key: key,
        uploadId,
        status: "pending",
        fileType,
        mimeType: normalizedMimeType,
        fileSize: BigInt(size),
        deleteCode,
        retentionDays: ttlDays,
        relativePath: folderPath,
        batchId,
        ownerHash,
        expiresAt: new Date(Date.now() + PENDING_UPLOAD_TTL_MS),
      },
      select: { id: true },
    });

    const partUrls = await Promise.all(
      Array.from({ length: partCount }, async (_, index) => {
        const partNumber = index + 1;
        const url = await getSignedUrl(
          client,
          new UploadPartCommand({
            Bucket: bucket,
            Key: key,
            UploadId: uploadId,
            PartNumber: partNumber,
            ContentType: "application/octet-stream",
          }),
          { expiresIn: R2_UPLOAD_URL_TTL_SECONDS },
        );

        return { partNumber, url };
      }),
    );

    res.status(201).json({
      status: "success",
      data: {
        fileId: file.id,
        key,
        uploadId,
        partSize: R2_PART_SIZE_BYTES,
        partCount,
        partUrls,
        retentionDays: ttlDays,
        batchId,
      },
    });
  } catch (error) {
    if (uploadId) {
      await client
        .send(
          new AbortMultipartUploadCommand({
            Bucket: bucket,
            Key: key,
            UploadId: uploadId,
          }),
        )
        .catch(() => {});
    }

    await prisma.file
      .deleteMany({ where: { r2Key: key, status: "pending" } })
      .catch(() => {});

    throw storageError("upload start", error);
  }
});

export const completeUpload = catchAsync(async (req, res) => {
  const { fileId, uploadId, key } = req.body ?? {};

  const file = await findFile(fileId);

  if (!file || file.status !== "pending") {
    throw new AppError("Upload not found or already completed.", 404);
  }

  if (file.uploadId !== uploadId || file.r2Key !== key) {
    throw new AppError("Invalid upload session.", 400);
  }

  assertFileOwner(file, req);

  const client = getR2Client();
  const bucket = getR2Bucket();
  const parts = [];
  let marker;

  try {
    do {
      const page = await client.send(
        new ListPartsCommand({
          Bucket: bucket,
          Key: file.r2Key,
          UploadId: uploadId,
          PartNumberMarker: marker,
        }),
      );

      parts.push(...(page.Parts ?? []));
      marker = page.IsTruncated ? page.NextPartNumberMarker : undefined;
    } while (marker);

    const needed = expectedPartCount(file.fileSize);
    const partNumbers = new Set(parts.map((part) => part.PartNumber));
    const isComplete =
      parts.length === needed &&
      Array.from({ length: needed }, (_, index) => index + 1).every(
        (partNumber) => partNumbers.has(partNumber),
      );

    if (!isComplete) {
      throw new AppError(
        "The upload is incomplete. Please upload the file again.",
        400,
      );
    }

    await client.send(
      new CompleteMultipartUploadCommand({
        Bucket: bucket,
        Key: file.r2Key,
        UploadId: uploadId,
        MultipartUpload: {
          Parts: parts
            .sort((a, b) => a.PartNumber - b.PartNumber)
            .map((part) => ({
              ETag: part.ETag,
              PartNumber: part.PartNumber,
            })),
        },
      }),
    );
  } catch (error) {
    throw storageError("upload completion", error);
  }

  const retentionDays = ALLOWED_RETENTION_DAYS.includes(file.retentionDays)
    ? file.retentionDays
    : FILE_TTL_DAYS;

  const updated = await prisma.file.update({
    where: { id: file.id },
    data: {
      status: "ready",
      uploadId: null,
      expiresAt: new Date(Date.now() + retentionDays * 24 * 60 * 60 * 1000),
    },
  });

  res.status(201).json({
    status: "success",
    data: {
      file: serializeFile(updated, { includeSensitive: true }),
      deleteCode: updated.deleteCode,
    },
  });
});

export const abortUpload = catchAsync(async (req, res) => {
  const { fileId, uploadId, key } = req.body ?? {};
  const file = await findFile(fileId);

  if (!file || file.status !== "pending") {
    return res.status(204).end();
  }

  if (file.uploadId !== uploadId || file.r2Key !== key) {
    throw new AppError("Invalid upload session.", 400);
  }

  assertFileOwner(file, req);

  try {
    await getR2Client().send(
      new AbortMultipartUploadCommand({
        Bucket: getR2Bucket(),
        Key: file.r2Key,
        UploadId: uploadId,
      }),
    );
  } catch (error) {
    if (error?.name !== "NoSuchUpload") {
      console.error("File storage abort upload failed:", error);
    }
  }

  await prisma.file.deleteMany({ where: { id: file.id } });

  res.status(204).end();
});

export const getFiles = catchAsync(async (req, res) => {
  const ownerHash = getOwnerHash(req);

  if (!ownerHash) {
    return res.status(200).json({
      status: "success",
      data: { files: [] },
    });
  }

  const files = await prisma.file.findMany({
    where: {
      ownerHash,
      status: "ready",
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });

  res.status(200).json({
    status: "success",
    data: {
      files: files.map((file) => serializeFile(file)),
    },
  });
});

export const getFile = catchAsync(async (req, res) => {
  const file = await findReadyFile(req.params.id);

  if (!file) throw new AppError("File not found!", 404);

  assertNotExpired(file);
  assertFileOwner(file, req);

  res.status(200).json({
    status: "success",
    data: {
      file: serializeFile(file),
    },
  });
});

export const downloadFile = catchAsync(async (req, res) => {
  const file = await findReadyFile(req.params.id);

  if (!file) throw new AppError("File not found!", 404);

  assertNotExpired(file);

  const asciiName = file.fileName
    .replace(/[^\x20-\x7E]/g, "_")
    .replace(/["\\]/g, "_");
  const encodedName = encodeURIComponent(file.fileName).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );

  let url;

  try {
    url = await getSignedUrl(
      getR2Client(),
      new GetObjectCommand({
        Bucket: getR2Bucket(),
        Key: file.r2Key,
        ResponseContentDisposition: `attachment; filename="${asciiName}"; filename*=UTF-8''${encodedName}`,
        ResponseContentType: file.mimeType || "application/octet-stream",
      }),
      { expiresIn: DOWNLOAD_URL_TTL_SECONDS },
    );
  } catch (error) {
    throw storageError("download", error);
  }

  res.setHeader("Cache-Control", "private, no-store");
  res.redirect(302, url);
});

export const emailFile = catchAsync(async (req, res) => {
  const file = await findReadyFile(req.params.id);

  if (!file) throw new AppError("File not found!", 404);

  assertNotExpired(file);
  assertFileOwner(file, req);
  assertEmailConfigured();

  const recipients = parseRecipients(req.body?.to);
  const message = cleanEmailMessage(req.body?.message);
  const rateLimitKey = req.ip || req.socket?.remoteAddress || "unknown";

  assertEmailRateLimit(rateLimitKey);

  const shareLink = `${getFrontendBaseUrl(req)}/share/${encodeURIComponent(file.id)}`;

  await sendFileShareEmail({ file, recipients, message, shareLink });

  res.status(200).json({
    status: "success",
    data: {
      sentTo: recipients,
      count: recipients.length,
    },
  });
});

export const emailBatch = catchAsync(async (req, res) => {
  const batchId = String(req.params.batchId ?? "").toLowerCase();

  if (!BATCH_ID_PATTERN.test(batchId)) {
    throw new AppError("Share link not found.", 404);
  }

  const files = await prisma.file.findMany({
    where: { batchId, status: "ready" },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });

  if (files.length === 0) {
    throw new AppError("Share link not found.", 404);
  }

  const now = Date.now();
  const activeFiles = files.filter((file) => file.expiresAt.getTime() > now);

  if (activeFiles.length === 0) {
    throw new AppError("This share link has expired.", 410);
  }

  assertFileOwner(activeFiles[0], req);
  assertEmailConfigured();

  const recipients = parseRecipients(req.body?.to);
  const message = cleanEmailMessage(req.body?.message);
  const rateLimitKey = req.ip || req.socket?.remoteAddress || "unknown";

  assertEmailRateLimit(rateLimitKey);

  const shareLink = `${getFrontendBaseUrl(req)}/share/${encodeURIComponent(batchId)}`;

  await sendBatchShareEmail({
    files: activeFiles,
    recipients,
    message,
    shareLink,
  });

  res.status(200).json({
    status: "success",
    data: {
      sentTo: recipients,
      count: recipients.length,
      fileCount: activeFiles.length,
    },
  });
});

export const deleteFile = catchAsync(async (req, res) => {
  const { id } = req.params;
  const { code } = req.body ?? {};

  const file = await findReadyFile(id);

  if (!file) throw new AppError("File not found!", 404);
  assertFileOwner(file, req);
  if (String(code ?? "") !== file.deleteCode)
    throw new AppError("Invalid delete code!", 400);

  try {
    await getR2Client().send(
      new DeleteObjectCommand({
        Bucket: getR2Bucket(),
        Key: file.r2Key,
      }),
    );
  } catch (error) {
    throw storageError("file deletion", error);
  }

  await prisma.file.deleteMany({ where: { id: file.id } });

  res.status(204).end();
});
