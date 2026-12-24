import "dotenv/config";
import AppError from "../middlewares/appError.js";
import { FILE_TTL_DAYS } from "../config/constants.js";

const DEFAULT_RESEND_API_URL = "https://api.resend.com/emails";
const DEFAULT_EMAIL_FROM = "ShareGB <onboarding@resend.dev>";
const MAX_RECIPIENTS = 5;
const MAX_LISTED_FILES = 20;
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

const formatListedFiles = (files) => {
  const listed = files.slice(0, MAX_LISTED_FILES);
  const textLines = listed.map(
    (file) =>
      `- ${file.relativePath || file.fileName} (${formatFileSize(file.fileSize)})`,
  );
  const hiddenCount = files.length - listed.length;

  if (hiddenCount > 0) {
    textLines.push(`- ... and ${hiddenCount} more file${hiddenCount === 1 ? "" : "s"}`);
  }

  const htmlItems = listed
    .map(
      (file) =>
        `<li style="margin:0 0 6px;"><strong>${escapeHtml(file.relativePath || file.fileName)}</strong> <span style="color:#8a8581;">(${escapeHtml(formatFileSize(file.fileSize))})</span></li>`,
    )
    .join("");

  const hiddenHtml =
    hiddenCount > 0
      ? `<li style="margin:0 0 6px;color:#8a8581;">... and ${hiddenCount} more file${hiddenCount === 1 ? "" : "s"}</li>`
      : "";

  return { textLines, html: htmlItems + hiddenHtml };
};

const buildFileEmailContent = ({ file, message, shareLink, expiryText }) => {
  const fileName = file.fileName;
  const fileSize = formatFileSize(file.fileSize);
  const ttlDays = file.retentionDays ?? FILE_TTL_DAYS;
  const intro = `${fileName} (${fileSize}) was shared with you on ShareGB.`;
  const note = `This link and the file will be deleted automatically on ${expiryText} (${ttlDays} days after upload). Anyone with this link can download the file.`;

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
    `Files stored securely · deleted automatically after ${ttlDays} days`,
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
          <p style="margin:16px 0 0;font-size:12px;line-height:1.6;color:#8a8581;">Files stored securely · deleted automatically after ${ttlDays} days<br />A product of MG World</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { text, html };
};

const buildBatchEmailContent = ({ files, message, shareLink, expiryText }) => {
  const count = files.length;
  const totalSize = files.reduce(
    (sum, file) => sum + Number(file.fileSize || 0),
    0,
  );
  const ttlDays = Math.max(
    ...files.map((file) => file.retentionDays ?? FILE_TTL_DAYS),
  );
  const isSingle = count === 1;
  const intro = isSingle
    ? `${formatFileSize(totalSize)} was shared with you on ShareGB.`
    : `${count} files (${formatFileSize(totalSize)} total) were shared with you on ShareGB.`;
  const note = isSingle
    ? `This link and the file will be deleted automatically after ${ttlDays} days (expires on ${expiryText}). Anyone with this link can download the file.`
    : `This link and the files will be deleted automatically after ${ttlDays} days; the last file expires on ${expiryText}. Anyone with this link can view and download every file.`;
  const list = formatListedFiles(files);

  const textLines = [];
  if (message) textLines.push(message, "");
  textLines.push(
    intro,
    "",
    isSingle ? "File:" : "Files:",
    ...list.textLines,
    "",
    isSingle
      ? "View and download the file here:"
      : "View and download the files here:",
    shareLink,
    "",
    note,
    "",
    "Shared with ShareGB",
    "A product of MG World",
    `Files stored securely · deleted automatically after ${ttlDays} days`,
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
          <h1 style="margin:8px 0 0;font-size:24px;line-height:1.25;color:#33312f;">${isSingle ? "A file was shared with you" : `${count} files were shared with you`}</h1>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 28px 0;">
          ${messageHtml}
          <p style="margin:0;font-size:16px;line-height:1.5;color:#33312f;">${escapeHtml(intro)}</p>
          <ul style="margin:14px 0 0;padding:0 0 0 20px;font-size:14px;line-height:1.6;color:#33312f;">
            ${list.html}
          </ul>
        </td>
      </tr>
      <tr>
        <td style="padding:24px 28px;">
          <a href="${escapeHtml(shareLink)}" style="display:inline-block;padding:14px 24px;border-radius:12px;background:#665ceb;color:#ffffff;font-size:16px;font-weight:700;text-decoration:none;">View and download files</a>
          <p style="margin:16px 0 0;font-size:12px;line-height:1.6;color:#6b6764;word-break:break-all;">Or open this link:<br /><a href="${escapeHtml(shareLink)}" style="color:#665ceb;">${escapeHtml(shareLink)}</a></p>
        </td>
      </tr>
      <tr>
        <td style="padding:0 28px 28px;">
          <p style="margin:0;padding:14px 16px;border-radius:10px;background:#f7f4fc;font-size:13px;line-height:1.6;color:#55514e;">${escapeHtml(note)}</p>
          <p style="margin:16px 0 0;font-size:12px;line-height:1.6;color:#8a8581;">Files stored securely · deleted automatically after ${ttlDays} days<br />A product of MG World</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { text, html };
};

const sendResendEmail = async ({ recipients, subject, text, html }) => {
  assertEmailConfigured();
  const apiKey = process.env.RESEND_API_KEY.trim();
  const from = process.env.EMAIL_FROM?.trim() || DEFAULT_EMAIL_FROM;
  const apiUrl = process.env.RESEND_API_URL?.trim() || DEFAULT_RESEND_API_URL;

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
        subject,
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

export const sendFileShareEmail = async ({
  file,
  recipients,
  message,
  shareLink,
}) => {
  const expiryText = formatExpiry(file.expiresAt);
  const { text, html } = buildFileEmailContent({
    file,
    message,
    shareLink,
    expiryText,
  });
  const subjectName =
    file.fileName.length > 80 ? `${file.fileName.slice(0, 77)}...` : file.fileName;

  return sendResendEmail({
    recipients,
    subject: `"${subjectName}" was shared with you on ShareGB`,
    text,
    html,
  });
};

export const sendBatchShareEmail = async ({
  files,
  recipients,
  message,
  shareLink,
}) => {
  const expiresAt = files.reduce(
    (latest, file) => (file.expiresAt > latest ? file.expiresAt : latest),
    files[0].expiresAt,
  );
  const expiryText = formatExpiry(expiresAt);
  const { text, html } = buildBatchEmailContent({
    files,
    message,
    shareLink,
    expiryText,
  });
  const subjectName =
    files[0].fileName.length > 80
      ? `${files[0].fileName.slice(0, 77)}...`
      : files[0].fileName;
  const subject =
    files.length === 1
      ? `"${subjectName}" was shared with you on ShareGB`
      : `${files.length} files were shared with you on ShareGB`;

  return sendResendEmail({ recipients, subject, text, html });
};
