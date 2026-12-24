import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mail,
  Send,
} from "lucide-react";
import { sendFileEmail } from "../services/fileServices";
import { FILE_TTL_DAYS, shareUrl } from "../config";
import formatFileSize from "../utils/formatFileSize";
import { formatDate } from "../utils/fileMeta";

const parseEmailList = (value) =>
  String(value ?? "")
    .split(/[\s,;]+/)
    .map((item) => item.trim())
    .filter(Boolean);

const buildMailtoHref = ({ file, to, message }) => {
  const link = shareUrl(file._id);
  const ttlDays = file.retentionDays ?? FILE_TTL_DAYS;
  const subject = `Shared with you on ShareGB: ${file.fileName}`;
  const lines = [];

  if (message.trim()) lines.push(message.trim(), "");

  lines.push(
    `${file.fileName} (${formatFileSize(file.fileSize)}) was shared with you on ShareGB.`,
    "",
    "Download it here:",
    link,
    "",
    `This link and the file will be deleted automatically on ${formatDate(file.expiresAt)} (${ttlDays} days after upload).`,
  );

  const safeRecipients = parseEmailList(to)
    .filter((email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    .join(",");

  return `mailto:${safeRecipients}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
};

const EmailShareForm = ({ file }) => {
  const [to, setTo] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState(null);
  const [error, setError] = useState(null);

  if (!file) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();

    const recipients = parseEmailList(to);
    if (recipients.length === 0) {
      setError({ message: "Add at least one recipient email address." });
      return;
    }

    setSending(true);
    setError(null);
    setSentTo(null);

    try {
      const response = await sendFileEmail(file._id, {
        to: recipients,
        message: message.trim(),
      });
      setSentTo(response?.data?.sentTo ?? recipients);
      setMessage("");
    } catch (err) {
      setError({
        message:
          err?.response?.data?.message ||
          err?.message ||
          "Could not send email right now.",
        notConfigured: err?.response?.status === 503,
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mt-6 rounded-2xl border border-brand-ink/10 bg-brand-mist/55 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-yellow text-brand-ink">
          <Mail className="h-4 w-4" />
        </span>
        <div>
          <p className="text-sm font-bold text-brand-ink">Send by email</p>
          <p className="mt-0.5 text-xs leading-relaxed text-brand-ink/55">
            Enter recipient emails and we will send them the download link, or
            open your own email app with the message ready.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <div>
          <label
            htmlFor={`email-to-${file._id}`}
            className="mb-1.5 block text-[10px] font-bold tracking-wider text-brand-ink/50 uppercase">
            Recipient email(s)
          </label>
          <input
            id={`email-to-${file._id}`}
            type="text"
            inputMode="email"
            autoComplete="email"
            placeholder="name@example.com, friend@example.com"
            value={to}
            disabled={sending}
            onChange={(event) => {
              setTo(event.target.value);
              if (error) setError(null);
              if (sentTo) setSentTo(null);
            }}
            className="w-full rounded-lg border border-brand-ink/15 bg-white px-3.5 py-3 text-base font-medium text-brand-ink placeholder:text-brand-ink/35 focus:border-brand-violet focus:ring-4 focus:ring-brand-violet/10 focus:outline-none disabled:opacity-60 sm:text-sm"
          />
        </div>

        <div>
          <label
            htmlFor={`email-message-${file._id}`}
            className="mb-1.5 block text-[10px] font-bold tracking-wider text-brand-ink/50 uppercase">
            Message <span className="font-medium normal-case">(optional)</span>
          </label>
          <textarea
            id={`email-message-${file._id}`}
            rows={2}
            maxLength={500}
            placeholder="Here is the file we talked about."
            value={message}
            disabled={sending}
            onChange={(event) => setMessage(event.target.value)}
            className="w-full resize-none rounded-lg border border-brand-ink/15 bg-white px-3.5 py-2.5 text-base font-medium text-brand-ink placeholder:text-brand-ink/35 focus:border-brand-violet focus:ring-4 focus:ring-brand-violet/10 focus:outline-none disabled:opacity-60 sm:text-sm"
          />
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-700">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error.message}</span>
            </div>
            {error.notConfigured && (
              <p className="mt-1.5 pl-5 font-medium text-red-700/80">
                You can still use “Open email app” to send the link yourself.
              </p>
            )}
          </div>
        )}

        {sentTo && (
          <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>Email sent to {sentTo.join(", ")}.</span>
          </div>
        )}

        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="submit"
            disabled={sending}
            className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand-violet px-4 text-sm font-bold text-white shadow-[0_12px_26px_-14px_rgba(102,92,235,0.95)] transition hover:bg-brand-violet-dark focus:ring-4 focus:ring-brand-violet/20 focus:outline-none disabled:cursor-not-allowed disabled:opacity-70">
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            {sending ? "Sending…" : "Send email"}
          </button>

          <a
            href={buildMailtoHref({ file, to, message })}
            className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-brand-ink/15 bg-white px-4 text-sm font-bold text-brand-ink transition hover:border-brand-ink/30 hover:bg-brand-mist focus:ring-4 focus:ring-brand-ink/5 focus:outline-none">
            <Mail className="h-4 w-4" />
            Open email app
          </a>
        </div>
      </form>
    </div>
  );
};

export default EmailShareForm;
