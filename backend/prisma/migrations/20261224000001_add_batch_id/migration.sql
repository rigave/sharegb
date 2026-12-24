-- Group files uploaded together in one batch so one share link opens all of them.
ALTER TABLE "files" ADD COLUMN "batch_id" TEXT;

CREATE INDEX "files_batch_id_status_expires_at_idx" ON "files"("batch_id", "status", "expires_at");
