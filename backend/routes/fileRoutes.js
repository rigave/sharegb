import express from "express";
import {
  initiateUpload,
  completeUpload,
  abortUpload,
  getFiles,
  getFile,
  emailFile,
  downloadFile,
  deleteFile,
} from "../controllers/fileControllers.js";

const router = express.Router();

router.post("/upload/initiate", initiateUpload);
router.post("/upload/complete", completeUpload);
router.post("/upload/abort", abortUpload);
router.get("/", getFiles);
router.get("/download/:id", downloadFile);
router.post("/:id/email", emailFile);
router.get("/:id", getFile);
router.delete("/:id", deleteFile);

export default router;
