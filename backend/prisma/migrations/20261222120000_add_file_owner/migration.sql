-- Private dashboards without accounts: each browser gets a high-entropy owner
-- token, and only its SHA-256 hash is stored with the file.
ALTER TABLE "files" ADD COLUMN "owner_hash" TEXT;

CREATE INDEX "files_owner_hash_status_expires_at_idx" ON "files"("owner_hash", "status", "expires_at");
