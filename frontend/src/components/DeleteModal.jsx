import { useState } from "react";
import { KeyRound, Loader2, Trash2 } from "lucide-react";

const DeleteModal = ({ isOpen, onClose, onConfirm }) => {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleClose = () => {
    if (submitting) return;
    setCode("");
    setError("");
    onClose();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (code.length !== 4) {
      setError("Enter your 4-digit delete code.");
      return;
    }

    setSubmitting(true);
    setError("");
    const result = await onConfirm(code);
    setSubmitting(false);

    if (result?.ok) {
      setCode("");
      setError("");
      onClose();
    } else {
      setError(result?.message || "Could not delete this share. Please try again.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-brand-ink/45 px-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-modal-title"
        className="max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto rounded-2xl border border-brand-ink/10 bg-white p-5 shadow-[0_30px_80px_-30px_rgba(51,49,47,0.6)] sm:p-6">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-yellow text-brand-ink">
          <Trash2 className="h-5 w-5" />
        </div>

        <h2
          id="delete-modal-title"
          className="mt-4 text-xl font-extrabold text-brand-ink">
          Delete this share?
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-brand-ink/55">
          Enter the 4-digit delete code. The share link stops working right away
          and the stored file is removed permanently.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="relative mt-5">
            <KeyRound className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-brand-violet" />
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              maxLength={4}
              value={code}
              disabled={submitting}
              onChange={(event) => {
                setCode(event.target.value.replace(/\D/g, ""));
                if (error) setError("");
              }}
              aria-label="4-digit delete code"
              className="w-full rounded-xl border border-brand-ink/15 bg-brand-mist py-3.5 pr-4 pl-11 text-center font-mono text-xl font-bold tracking-[0.5em] text-brand-ink placeholder:text-brand-ink/25 focus:border-brand-violet focus:ring-4 focus:ring-brand-violet/10 focus:outline-none disabled:opacity-60"
              placeholder="••••"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {error}
            </p>
          )}

          <div className="mt-6 flex justify-end gap-2">
            <button
              type="button"
              onClick={handleClose}
              disabled={submitting}
              className="cursor-pointer rounded-xl px-4 py-2.5 text-sm font-semibold text-brand-ink/60 transition hover:bg-brand-mist hover:text-brand-ink disabled:cursor-not-allowed disabled:opacity-50">
              Cancel
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-red-500 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-70">
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? "Deleting…" : "Delete"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default DeleteModal;
