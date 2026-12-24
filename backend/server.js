import dotenv from "dotenv";
dotenv.config();

process.on("uncaughtException", (err) => {
  console.log(err.name, err.message);
  console.log("UNCAUGHT EXCEPTION! Shutting down..");
  process.exit(1);
});

import app from "./app.js";
import connectDB, { disconnectDB } from "./config/db.js";
import { startCleanupJob } from "./services/cleanupExpiredFiles.js";
import {
  ALLOWED_RETENTION_DAYS,
  MAX_FILE_SIZE_GB,
} from "./config/constants.js";
import { isR2Configured } from "./config/r2.js";

const PORT = process.env.PORT || 5000;

await connectDB();
startCleanupJob();

const server = app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(
    `Share links auto-delete after ${ALLOWED_RETENTION_DAYS.slice(0, -1).join(", ")}, or ${ALLOWED_RETENTION_DAYS.at(-1)} days (cleanup runs hourly), max file size ${MAX_FILE_SIZE_GB} GB`,
  );
  console.log(
    isR2Configured()
      ? "File storage is configured"
      : "WARNING: File storage is not configured yet. Add R2_* variables to backend/.env",
  );
});

server.requestTimeout = 30 * 60 * 1000;

process.on("unhandledRejection", (err) => {
  console.log(err.name, err.message);
  console.log("UNHANDLED REJECTION! Shutting down..");

  server.close(() => {
    process.exit(1);
  });
});

const shutdown = (signal) => {
  console.log(`${signal} received. Shutting down gracefully..`);

  server.close(async () => {
    await disconnectDB().catch(() => {});
    process.exit(0);
  });
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
