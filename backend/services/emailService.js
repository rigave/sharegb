import "dotenv/config";
import AppError from "../middlewares/appError.js";
import { FILE_TTL_DAYS } from "../config/constants.js";

const DEFAULT_RESEND_API_URL = "https://api.resend.com/emails";
const DEFAULT_EMAIL_FROM = "ShareGB <onboarding@resend.dev>";
const MAX_RECIPIENTS = 5;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const EMAIL_NOT_CONFIGURED_MESSAGE =
  'Email sending is not configured yet. Add RESEND_API_KEY (and EMAIL_FROM) to the backend environment, or use "Open email app" to send the link yourself.';

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX = 10;
const emailAttempts = new Map();

export const isEmailConfigured = () =>
  Boolean(process.env.RESEND_API_KEY?.trim());

export const assertEmailConfigured = () => {
  if (!isEmailConfigured()) {
    throw new AppError(EMAIL_NOT_CONFIGURED_MESSAGE, 503);
  }
};

const escapeHtml = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

const formatFileSize = (bytes) => {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value <= 0) return "0 B";

  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(
    Math.floor(Math.log(value) / Math.log(1024)),
    units.length - 1,
  );
  const size = value / 1024 ** index;
  const digits = index === 0 ? 0 : size >= 10 ? 1 : 2;

  return `${size.toFixed(digits)} ${units[index]}`;
};

const formatExpiry = (date) =>
  `${new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(date)} UTC`;

export const parseRecipients = (input) => {
  const raw = Array.isArray(input)
    ? input
    : String(input ?? "").split(/[\s,;]+/);

  const recipients = [];
  const seen = new Set();

  for (const item of raw) {
    const email = String(item ?? "").trim();
    if (!email) continue;

    if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
      throw new AppError(`"${email}" is not a valid email address.`, 400);
    }

    const key = email.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      recipients.push(email);
    }
  }

  if (recipients.length === 0) {
    throw new AppError("Add at least one recipient email address.", 400);
  }

  if (recipients.length > MAX_RECIPIENTS) {
    throw new AppError(
      `You can email up to ${MAX_RECIPIENTS} recipients at once.`,
      400,
    );
  }

  return recipients;
};

export const cleanEmailMessage = (input) =>
  String(input ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .trim()
    .slice(0, 1000);

export const assertEmailRateLimit = (key) => {
  const now = Date.now();
  const recent = (emailAttempts.get(key) ?? []).filter(
    (timestamp) => now - timestamp < RATE_LIMIT_WINDOW_MS,
  );

  if (recent.length >= RATE_LIMIT_MAX) {
    throw new AppError(
      "Too many email requests. Please wait a few minutes and try again.",
      429,
    );
  }

  recent.push(now);
  emailAttempts.set(key, recent);
};

export const getFrontendBaseUrl = (req) => {
  const configured =
    process.env.FRONTEND_URL?.trim() || process.env.APP_URL?.trim();
  const origin = req.get("origin")?.trim();
  const candidate = (configured || origin || "http://localhost:5173").replace(
    /\/+$/,
    "",
  );

  try {
    const parsed = new URL(candidate);
    if (!["http:", "https:"].includes(parsed.protocol)) {
      throw new Error("Unsupported protocol");
    }
    return parsed.origin;
  } catch {
    if (configured) {
      console.error(
        "FRONTEND_URL is not a valid http(s) URL; falling back to request origin.",
      );
    }
    return "http://localhost:5173";
  }
};

const buildEmailContent = ({ file, message, shareLink, expiryText }) => {
  const fileName = file.fileName;
  const fileSize = formatFileSize(file.fileSize);
  const intro = `${fileName} (${fileSize}) was shared with you on ShareGB.`;
  const note = `This link and the file will be deleted automatically on ${expiryText} (${FILE_TTL_DAYS} days after upload). Anyone with this link can download the file.`;

  const textLines = [];
  if (message) textLines.push(message, "");
  textLines.push(
    intro,
    "",
    "Download your file here:",
    shareLink,
    "",
    note,
    "",
    "Shared with ShareGB",
    "A product of MG World",
    `Files stored securely · deleted automatically after ${FILE_TTL_DAYS} days`,
  );
  const text = textLines.join("\n");

  const messageHtml = message
    ? `<div style="margin:0 0 20px;padding:14px 16px;border-left:4px solid #ffe04b;background:#f7f4fc;border-radius:8px;color:#33312f;white-space:pre-wrap;">${escapeHtml(message)}</div>`
    : "";

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px 12px;background:#f7f4fc;font-family:Arial,Helvetica,sans-serif;color:#33312f;">
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e8e2f5;">
      <tr>
        <td style="height:6px;background:#665ceb;font-size:0;line-height:0;">&nbsp;</td>
      </tr>
      <tr>
        <td style="padding:28px 28px 8px;">
          <p style="margin:0;font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#665ceb;">ShareGB</p>
          <h1 style="margin:8px 0 0;font-size:24px;line-height:1.25;color:#33312f;">A file was shared with you</h1>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 28px 0;">
          ${messageHtml}
          <p style="margin:0;font-size:16px;line-height:1.5;color:#33312f;"><strong>${escapeHtml(fileName)}</strong> (${escapeHtml(fileSize)}) was shared with you on ShareGB.</p>
        </td>
      </tr>
      <tr>
        <td style="padding:24px 28px;">
          <a href="${escapeHtml(shareLink)}" style="display:inline-block;padding:14px 24px;border-radius:12px;background:#665ceb;color:#ffffff;font-size:16px;font-weight:700;text-decoration:none;">Download file</a>
          <p style="margin:16px 0 0;font-size:12px;line-height:1.6;color:#6b6764;word-break:break-all;">Or open this link:<br /><a href="${escapeHtml(shareLink)}" style="color:#665ceb;">${escapeHtml(shareLink)}</a></p>
        </td>
      </tr>
      <tr>
        <td style="padding:0 28px 28px;">
          <p style="margin:0;padding:14px 16px;border-radius:10px;background:#f7f4fc;font-size:13px;line-height:1.6;color:#55514e;">${escapeHtml(note)}</p>
          <p style="margin:16px 0 0;font-size:12px;line-height:1.6;color:#8a8581;">Files stored securely · deleted automatically after ${FILE_TTL_DAYS} days<br />A product of MG World</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { text, html };
};

export const sendFileShareEmail = async ({
  file,
  recipients,
  message,
  shareLink,
}) => {
  assertEmailConfigured();
  const apiKey = process.env.RESEND_API_KEY.trim();

  const from = process.env.EMAIL_FROM?.trim() || DEFAULT_EMAIL_FROM;
  const apiUrl = process.env.RESEND_API_URL?.trim() || DEFAULT_RESEND_API_URL;
  const expiryText = formatExpiry(file.expiresAt);
  const { text, html } = buildEmailContent({
    file,
    message,
    shareLink,
    expiryText,
  });
  const subjectName =
    file.fileName.length > 80 ? `${file.fileName.slice(0, 77)}...` : file.fileName;

  let response;

  try {
    response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: recipients,
        subject: `"${subjectName}" was shared with you on ShareGB`,
        text,
        html,
      }),
    });
  } catch (error) {
    console.error("Email request failed:", error.message);
    throw new AppError(
      "Email could not be sent right now. Please try again or share the link instead.",
      502,
    );
  }

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    console.error(
      "Email provider rejected the message:",
      response.status,
      payload?.message || payload?.name || "Unknown error",
    );
    throw new AppError(
      "Email could not be sent right now. Please check the email settings or share the link instead.",
      502,
    );
  }

  return response.json().catch(() => ({}));
};
