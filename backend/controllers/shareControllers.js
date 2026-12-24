import prisma from "../config/prisma.js";
import catchAsync from "../middlewares/catchAsync.js";
import AppError from "../middlewares/appError.js";
import { serializeFile } from "../utils/serializers.js";
import { BATCH_ID_PATTERN } from "../config/constants.js";

const activeBatchFiles = async (batchId) => {
  const files = await prisma.file.findMany({
    where: { batchId, status: "ready" },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });

  if (files.length === 0) {
    throw new AppError("Share link not found.", 404);
  }

  const now = Date.now();
  const active = files.filter((file) => file.expiresAt.getTime() > now);

  if (active.length === 0) {
    throw new AppError("This share link has expired.", 410);
  }

  return active;
};

/**
 * Resolves a share id to either a single ready file or a batch of files
 * uploaded together. Expired links respond with 410 so the UI can explain
 * what happened.
 */
export const getSharedItem = catchAsync(async (req, res) => {
  const { id } = req.params;

  if (typeof id !== "string" || !id) {
    throw new AppError("Share link not found.", 404);
  }

  const now = Date.now();
  const file = await prisma.file.findUnique({ where: { id } });

  if (file) {
    if (file.status !== "ready") {
      throw new AppError("Share link not found.", 404);
    }

    if (file.expiresAt.getTime() <= now) {
      throw new AppError("This share link has expired.", 410);
    }

    res.status(200).json({
      status: "success",
      data: {
        kind: "file",
        item: serializeFile(file),
      },
    });
    return;
  }

  if (!BATCH_ID_PATTERN.test(id)) {
    throw new AppError("Share link not found.", 404);
  }

  const batchId = id.toLowerCase();
  const files = await activeBatchFiles(batchId);
  const expiresAt = files.reduce(
    (latest, item) => (item.expiresAt > latest ? item.expiresAt : latest),
    files[0].expiresAt,
  );

  res.status(200).json({
    status: "success",
    data: {
      kind: "batch",
      batchId,
      items: files.map((item) => serializeFile(item)),
      expiresAt,
    },
  });
});
