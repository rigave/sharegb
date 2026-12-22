import {
  AbortMultipartUploadCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import prisma from "../config/prisma.js";
import { getR2Bucket, getR2Client, isR2Configured } from "../config/r2.js";

const isMissingObject = (error) =>
  error?.name === "NoSuchKey" ||
  error?.name === "NoSuchUpload" ||
  error?.$metadata?.httpStatusCode === 404;

const deleteR2Object = async (key) => {
  try {
    await getR2Client().send(
      new DeleteObjectCommand({
        Bucket: getR2Bucket(),
        Key: key,
      }),
    );
    return true;
  } catch (error) {
    // DeleteObject is idempotent, so a missing key is already "deleted".
    if (isMissingObject(error)) return true;
    console.error(`Cloudflare R2 cleanup failed for ${key}:`, error.message);
    return false;
  }
};

const abortR2Upload = async (key, uploadId) => {
  try {
    if (uploadId) {
      await getR2Client().send(
        new AbortMultipartUploadCommand({
          Bucket: getR2Bucket(),
          Key: key,
          UploadId: uploadId,
        }),
      );
    }
    return true;
  } catch (error) {
    if (isMissingObject(error)) return true;
    console.error(`Cloudflare R2 abort cleanup failed for ${key}:`, error.message);
    return false;
  }
};

/**
 * Runs hourly:
 *  - ready files past their 7-day expiry: delete the R2 object, then the DB row
 *  - abandoned pending multipart uploads: abort the upload, then delete the DB row
 *  - shared links past their 7-day expiry: delete the DB row
 */
export const deleteExpiredFiles = async () => {
  const now = new Date();
  let deletedFiles = 0;
  let deletedPending = 0;

  const expiredFiles = await prisma.file.findMany({
    where: { status: "ready", expiresAt: { lte: now } },
  });

  if (expiredFiles.length > 0) {
    if (!isR2Configured()) {
      console.error(
        "Cloudflare R2 cleanup skipped: storage credentials are not configured.",
      );
    } else {
      for (const file of expiredFiles) {
        const removed = await deleteR2Object(file.r2Key);
        if (!removed) continue;

        await prisma.file.deleteMany({ where: { id: file.id } });
        deletedFiles += 1;
      }
    }
  }

  const staleUploads = await prisma.file.findMany({
    where: { status: "pending", expiresAt: { lte: now } },
  });

  if (staleUploads.length > 0) {
    for (const file of staleUploads) {
      if (isR2Configured()) {
        const aborted = await abortR2Upload(file.r2Key, file.uploadId);
        if (!aborted) continue;
      }

      await prisma.file.deleteMany({ where: { id: file.id } });
      deletedPending += 1;
    }
  }

  const linkResult = await prisma.link.deleteMany({
    where: { expiresAt: { lte: now } },
  });
  const deletedLinks = linkResult.count ?? 0;

  if (deletedFiles + deletedPending + deletedLinks > 0) {
    console.log(
      `Cleanup removed ${deletedFiles} expired file(s), ${deletedPending} abandoned upload(s) and ${deletedLinks} expired link(s)`,
    );
  }

  return {
    files: deletedFiles,
    pendingUploads: deletedPending,
    links: deletedLinks,
  };
};

const ONE_HOUR = 60 * 60 * 60 * 1000;

export const startCleanupJob = () => {
  const run = () => {
    deleteExpiredFiles().catch((error) => {
      console.error("Expired file cleanup failed:", error.message);
    });
  };

  run();

  const timer = setInterval(run, ONE_HOUR);
  timer.unref?.();
  return timer;
};
