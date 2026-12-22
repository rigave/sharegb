import "dotenv/config";
import { S3Client } from "@aws-sdk/client-s3";
import AppError from "../middlewares/appError.js";

let client;
let cachedConfigKey = "";

const readConfig = () => ({
  accountId: process.env.R2_ACCOUNT_ID?.trim(),
  accessKeyId: process.env.R2_ACCESS_KEY_ID?.trim(),
  secretAccessKey: process.env.R2_SECRET_ACCESS_KEY?.trim(),
  bucketName: process.env.R2_BUCKET_NAME?.trim(),
  // Optional override for local / S3-compatible testing endpoints.
  endpoint: process.env.R2_ENDPOINT?.trim() || "",
});

export const isR2Configured = () => {
  const config = readConfig();
  const hasBaseConfig = [
    config.accessKeyId,
    config.secretAccessKey,
    config.bucketName,
  ].every(Boolean);

  return hasBaseConfig && Boolean(config.endpoint || config.accountId);
};

const assertConfig = () => {
  if (!isR2Configured()) {
    console.error(
      "File storage is not configured. Add R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_BUCKET_NAME to backend/.env.",
    );
    throw new AppError(
      "File storage is not configured yet. Please try again later.",
      500,
    );
  }

  return readConfig();
};

export const getR2Bucket = () => assertConfig().bucketName;

export const getR2Client = () => {
  const config = assertConfig();
  const endpoint =
    config.endpoint ||
    `https://${config.accountId}.r2.cloudflarestorage.com`;
  const configKey = [
    endpoint,
    config.accessKeyId,
    config.secretAccessKey,
  ].join(":");

  if (!client || cachedConfigKey !== configKey) {
    client = new S3Client({
      region: "auto",
      endpoint,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
      forcePathStyle: Boolean(config.endpoint),
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
    cachedConfigKey = configKey;
  }

  return client;
};
