import crypto from "node:crypto";
import AppError from "../middlewares/appError.js";

/**
 * ShareGB keeps each browser's dashboard private without requiring an account.
 * The browser generates a 256-bit token once, stores it in localStorage, and
 * sends it as `X-Owner-Token`. Only its SHA-256 hash is stored in PostgreSQL.
 */
const OWNER_TOKEN_PATTERN = /^[a-f0-9]{64}$/i;

export const getOwnerToken = (req) => {
  const header = req.get?.("x-owner-token") ?? req.headers?.["x-owner-token"];
  const token = typeof header === "string" ? header.trim() : "";

  return OWNER_TOKEN_PATTERN.test(token) ? token.toLowerCase() : "";
};

export const hashOwnerToken = (token) =>
  token ? crypto.createHash("sha256").update(token).digest("hex") : null;

export const getOwnerHash = (req) => hashOwnerToken(getOwnerToken(req));

const hashesMatch = (left, right) => {
  if (!left || !right || left.length !== right.length) return false;
  return crypto.timingSafeEqual(Buffer.from(left), Buffer.from(right));
};

/**
 * Files uploaded before the private-dashboard change have no owner hash. They
 * remain manageable with their delete code and keep working through their
 * share links, but they are not listed in any dashboard.
 */
export const assertFileOwner = (file, req) => {
  if (!file.ownerHash) return;

  if (!hashesMatch(getOwnerHash(req), file.ownerHash)) {
    throw new AppError(
      "This file belongs to a different browser. Open your dashboard from the browser that uploaded it.",
      403,
    );
  }
};
