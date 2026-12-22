import "dotenv/config";
import {
  GetBucketCorsCommand,
  PutBucketCorsCommand,
} from "@aws-sdk/client-s3";
import { getR2Bucket, getR2Client } from "../config/r2.js";

/**
 * Applies the R2 bucket CORS policy required for direct browser uploads.
 *
 * Usage:
 *   npm run r2:cors -- https://your-app.vercel.app http://localhost:5173
 *   npm run r2:cors -- --allow-all
 *   npm run r2:cors -- --show
 *
 * Origins can also be supplied through CORS_ORIGINS (comma-separated) or
 * FRONTEND_URL. Needs an R2 API token with Admin Read & Write permission.
 */
const normalizeOrigin = (value) => {
  const origin = String(value ?? "")
    .trim()
    .replace(/\/+$/, "");

  if (origin === "*") return origin;

  if (
    !/^https?:\/\/[^/\s]+$/i.test(origin) &&
    !/^https?:\/\/\*\.[^/\s]+$/i.test(origin)
  ) {
    throw new Error(
      `Invalid origin "${value}". Use scheme + host only, for example https://sharegb.vercel.app`,
    );
  }

  return origin;
};

const args = process.argv.slice(2);
const flags = new Set(args.filter((arg) => arg.startsWith("--")));
const cliOrigins = args.filter((arg) => !arg.startsWith("--"));
const envOrigins = String(process.env.CORS_ORIGINS ?? "")
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean);
const frontendOrigin = process.env.FRONTEND_URL?.trim();

const collected = [
  ...cliOrigins,
  ...envOrigins,
  ...(frontendOrigin ? [frontendOrigin] : []),
];
const allowAll = flags.has("--allow-all");

const main = async () => {
  let origins;

  try {
    origins = [...new Set(collected.map(normalizeOrigin))];
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
    return;
  }

  const client = getR2Client();
  const bucket = getR2Bucket();

  if (flags.has("--show")) {
    const current = await client.send(new GetBucketCorsCommand({ Bucket: bucket }));
    console.log(`Current CORS policy for bucket "${bucket}":`);
    console.log(JSON.stringify(current.CORSRules ?? [], null, 2));
    return;
  }

  const allowedOrigins = allowAll ? ["*"] : origins;

  if (allowedOrigins.length === 0) {
    console.error(
      "No frontend origin provided.\n\n" +
        "Run one of:\n" +
        "  npm run r2:cors -- https://sharegb.vercel.app\n" +
        "  npm run r2:cors -- https://sharegb.vercel.app http://localhost:5173\n" +
        "  npm run r2:cors -- --allow-all\n\n" +
        "You can also set CORS_ORIGINS or FRONTEND_URL in backend/.env.",
    );
    process.exitCode = 1;
    return;
  }

  await client.send(
    new PutBucketCorsCommand({
      Bucket: bucket,
      CORSConfiguration: {
        CORSRules: [
          {
            AllowedOrigins: allowedOrigins,
            AllowedMethods: ["PUT", "GET", "HEAD"],
            AllowedHeaders: ["Content-Type"],
            ExposeHeaders: ["ETag"],
            MaxAgeSeconds: 3600,
          },
        ],
      },
    }),
  );

  console.log(`CORS policy applied to bucket "${bucket}" for:`);
  for (const origin of allowedOrigins) console.log(`  - ${origin}`);
  console.log("Allowed: PUT, GET, HEAD · Headers: Content-Type · Exposed: ETag");
  console.log("CORS changes can take up to 30 seconds to propagate.");
};

main().catch((error) => {
  const status = error?.$metadata?.httpStatusCode;
  if (error?.name === "AccessDenied" || status === 403) {
    console.error(
      "Cloudflare R2 denied the CORS update (AccessDenied).\n" +
        "Use an R2 API token with Admin Read & Write permission, or paste the CORS JSON " +
        "from README.md into Cloudflare Dashboard -> R2 -> your bucket -> Settings -> CORS Policy.",
    );
  } else {
    console.error(`Could not update R2 CORS: ${error?.message || error}`);
  }
  process.exitCode = 1;
});
