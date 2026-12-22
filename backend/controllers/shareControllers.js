import mongoose from "mongoose";
import File from "../models/file.js";
import Link from "../models/link.js";
import catchAsync from "../middlewares/catchAsync.js";
import AppError from "../middlewares/appError.js";

/**
 * Resolves a share id to either a ready file or a shared link.
 * Expired items respond with 410 so the UI can explain what happened.
 */
export const getSharedItem = catchAsync(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("Share link not found.", 404);
  }

  const now = new Date();
  const file = await File.findById(id);
  const link = file ? null : await Link.findById(id);

  if (!file && !link) {
    throw new AppError("Share link not found.", 404);
  }

  if (file) {
    if (file.status !== "ready") {
      throw new AppError("Share link not found.", 404);
    }

    if (new Date(file.expiresAt) <= now) {
      throw new AppError("This share link has expired.", 410);
    }

    const item = file.toObject();
    delete item.deleteCode;
    delete item.uploadId;

    return res.status(200).json({
      status: "success",
      data: {
        kind: "file",
        item,
      },
    });
  }

  if (new Date(link.expiresAt) <= now) {
    throw new AppError("This share link has expired.", 410);
  }

  const item = link.toObject();
  delete item.deleteCode;

  res.status(200).json({
    status: "success",
    data: {
      kind: "link",
      item,
    },
  });
});
