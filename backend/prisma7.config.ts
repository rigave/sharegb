import "dotenv/config";
import { defineConfig } from "prisma/config";

// Migrations use DIRECT_URL when provided (for pooled database URLs),
// otherwise they fall back to the runtime DATABASE_URL.
const datasourceUrl =
  process.env.DIRECT_URL?.trim() ||
  process.env.DATABASE_URL?.trim() ||
  "postgresql://postgres:postgres@localhost:5432/sharegb?schema=public";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: datasourceUrl,
  },
});
