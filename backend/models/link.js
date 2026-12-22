import mongoose from "mongoose";
import { FILE_TTL_DAYS } from "../config/constants.js";

const linkSchema = mongoose.Schema(
  {
    url: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2048,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    host: {
      type: String,
      required: true,
      trim: true,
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

const Link = mongoose.model("Link", linkSchema);

export default Link;
