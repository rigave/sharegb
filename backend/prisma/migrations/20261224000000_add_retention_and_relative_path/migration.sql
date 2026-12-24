-- Per-upload retention (3, 5, or 7 days) and optional folder path metadata.
ALTER TABLE "files" ADD COLUMN "retention_days" INTEGER NOT NULL DEFAULT 7;
ALTER TABLE "files" ADD COLUMN "relative_path" TEXT;
