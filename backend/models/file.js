import mongoose from "mongoose";
import { FILE_TTL_DAYS } from "../config/constants.js";

const fileSchema = mongoose.Schema(
  {
    fileName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },
    // Object key inside the Cloudflare R2 bucket.
    r2Key: {
      type: String,
      required: true,
      unique: true,
    },
    // Only set while a multipart upload is in progress.
    uploadId: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      enum: ["pending", "ready"],
      default: "ready",
      index: true,
    },
    fileType: {
      type: String,
      required: true,
      enum: [
        "image",
        "pdf",
        "audio",
        "doc",
        "design",
        "archive",
        "video",
        "other",
      ],
    },
    mimeType: {
      type: String,
      required: true,
      default: "application/octet-stream",
    },
    fileSize: {
      type: Number,
      required: true,
      min: 0,
    },
    deleteCode: {
      type: String,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
      default: () =>
        new Date(Date.now() + FILE_TTL_DAYS * 24 * 60 * 60 * 1000),
    },
  },
  { timestamps: true },
);

fileSchema.index({ status: 1, expiresAt: 1 });

const File = mongoose.model("File", fileSchema);

export default File;
