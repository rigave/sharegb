import prisma from "../config/prisma.js";
import catchAsync from "../middlewares/catchAsync.js";
import AppError from "../middlewares/appError.js";
import { serializeFile } from "../utils/serializers.js";

/**
 * Resolves a share id to a ready file. Expired files respond with 410 so the
 * UI can explain what happened.
 */
export const getSharedItem = catchAsync(async (req, res) => {
  const { id } = req.params;

  if (typeof id !== "string" || !id) {
    throw new AppError("Share link not found.", 404);
  }

  const now = Date.now();
  const file = await prisma.file.findUnique({ where: { id } });

  if (!file || file.status !== "ready") {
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
});
