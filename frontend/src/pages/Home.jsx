import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  Clock,
  FolderOpen,
  HardDrive,
  Hourglass,
  Link2,
  Mail,
  Menu,
  Share2,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import BrandLogo from "../components/BrandLogo";
import ShareWidget from "../components/ShareWidget";
import FileCard from "../components/FileCard";
import DeleteModal from "../components/DeleteModal";
import EmailShareModal from "../components/EmailShareModal";
import ShareResult from "../components/ShareResult";
import useFiles from "../hooks/useFiles";
import formatFileSize from "../utils/formatFileSize";
import { getDaysLeft } from "../utils/fileMeta";
import { MAX_FILE_SIZE_LABEL, RETENTION_DAYS_LABEL } from "../config";

const FEATURE_MENU = [
  {
    icon: FolderOpen,
    title: "Files or folders",
    text: "Pick several files at once or upload a whole folder — any file type, up to 3 GB each.",
    href: "#share",
    linkLabel: "Start an upload",
  },
  {
    icon: Mail,
    title: "Send by email",
    text: "Upload once, then email the download link to one or more recipients.",
    href: "#share",
    linkLabel: "Send a file",
  },
  {
    icon: Link2,
    title: "Share a link",
    text: "Or copy one short ShareGB link and share it anywhere you like.",
    href: "#share",
    linkLabel: "Create a link",
  },
  {
    icon: Clock,
    title: "Auto-delete in 3–7 days",
    text: "Choose 3, 5, or 7 days — files are removed from storage and our database automatically.",
    href: "#how-it-works",
    linkLabel: "See how it works",
  },
];

const STEPS = [
  {
    icon: Upload,
    title: "Upload files or a folder",
    text: "Add one file, multiple files, or an entire folder — up to 3 GB each. Cancel or retry any upload.",
  },
  {
    icon: Mail,
    title: "Send by email or link",
    text: "Enter recipient emails or copy your ShareGB links, then share them with anyone.",
  },
  {
    icon: Clock,
    title: `Deleted after ${RETENTION_DAYS_LABEL}`,
    text: "Pick 3, 5, or 7 days — the file and its link are removed automatically.",
  },
];

const MOBILE_LINKS = [
  { label: "How it works", href: "#how-it-works" },
  { label: "My files", href: "#dashboard" },
  { label: "Storage", href: "#storage" },
];

const Home = () => {
  const {
    files,
    uploadFiles,
    deleteItem,
    loading,
    uploading,
    progress,
    jobs,
    currentJob,
    lastCreated,
    clearLastCreated,
    success,
    error,
    cancelJob,
    cancelAll,
    retryJob,
    retryFailed,
    clearFinished,
  } = useFiles();

  const [featuresOpen, setFeaturesOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [emailFile, setEmailFile] = useState(null);
  const navRef = useRef(null);
  const headerRef = useRef(null);

  useEffect(() => {
    if (!featuresOpen) return;

    const handlePointerDown = (event) => {
      if (!navRef.current?.contains(event.target)) setFeaturesOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setFeaturesOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [featuresOpen]);

  useEffect(() => {
    if (!mobileOpen) return;

    const handlePointerDown = (event) => {
      if (!headerRef.current?.contains(event.target)) setMobileOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setMobileOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileOpen]);

  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const handleChange = (event) => {
      if (event.matches) setMobileOpen(false);
    };

    query.addEventListener("change", handleChange);
    return () => query.removeEventListener("change", handleChange);
  }, []);

  const openModal = (fileId) => {
    setSelected(fileId);
    setIsOpen(true);
  };

  const handleDeleteConfirm = async (code) => {
    if (!selected) return { ok: false, message: "Nothing selected to delete." };
    return deleteItem(selected, code);
  };

  const items = [...files].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  const totalSize = files.reduce((sum, file) => sum + (file.fileSize || 0), 0);
  const expiringSoon = files.filter(
    (file) => getDaysLeft(file.expiresAt) <= 2,
  ).length;
  const batchCounts = files.reduce((counts, file) => {
    if (file.batchId) {
      counts.set(file.batchId, (counts.get(file.batchId) ?? 0) + 1);
    }
    return counts;
  }, new Map());

  return (
    <div className="app-shell-bg relative min-h-screen min-h-dvh overflow-x-hidden text-brand-ink">
      <header ref={headerRef} className="relative z-30">
        <div className="relative mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-4 sm:px-8 sm:py-5">
          <BrandLogo />

          <nav
            ref={navRef}
            className="absolute top-1/2 left-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-1 lg:flex">
            <button
              type="button"
              onClick={() => setFeaturesOpen((open) => !open)}
              aria-expanded={featuresOpen}
              aria-haspopup="true"
              className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
                featuresOpen
                  ? "bg-brand-yellow/45 text-brand-ink"
                  : "text-brand-ink/75 hover:bg-white/70 hover:text-brand-ink"
              }`}>
              Features
              <ChevronDown
                className={`h-4 w-4 transition-transform ${featuresOpen ? "rotate-180" : ""}`}
              />
            </button>
            <a
              href="#how-it-works"
              onClick={() => setFeaturesOpen(false)}
              className="rounded-lg px-4 py-2.5 text-sm font-semibold text-brand-ink/75 transition hover:bg-white/70 hover:text-brand-ink">
              How it works
            </a>
            <a
              href="#dashboard"
              onClick={() => setFeaturesOpen(false)}
              className="rounded-lg px-4 py-2.5 text-sm font-semibold text-brand-ink/75 transition hover:bg-white/70 hover:text-brand-ink">
              My files
            </a>
            <a
              href="#storage"
              onClick={() => setFeaturesOpen(false)}
              className="rounded-lg px-4 py-2.5 text-sm font-semibold text-brand-ink/75 transition hover:bg-white/70 hover:text-brand-ink">
              Storage
            </a>

            {featuresOpen && (
              <div className="absolute top-full left-1/2 z-40 mt-3 w-[min(920px,calc(100vw-3rem))] -translate-x-1/2 overflow-hidden rounded-xl border border-brand-ink/10 bg-white shadow-[0_34px_80px_-32px_rgba(51,49,47,0.5)]">
                <div className="grid grid-cols-4">
                  {FEATURE_MENU.map((feature) => (
                    <a
                      key={feature.title}
                      href={feature.href}
                      onClick={() => setFeaturesOpen(false)}
                      className="group flex flex-col border-r border-brand-ink/10 p-5 transition last:border-r-0 hover:bg-brand-mist/50">
                      <div className="flex h-20 items-center justify-center rounded-lg border border-brand-ink/10 bg-brand-mist/70 transition group-hover:border-brand-lavender/50 group-hover:bg-brand-yellow/35">
                        <feature.icon className="h-8 w-8 text-brand-violet" />
                      </div>
                      <h3 className="mt-4 text-base font-extrabold text-brand-ink">
                        {feature.title}
                      </h3>
                      <p className="mt-2 flex-1 text-sm leading-relaxed text-brand-ink/55">
                        {feature.text}
                      </p>
                      <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-brand-ink">
                        {feature.linkLabel}
                        <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                      </span>
                    </a>
                  ))}
                </div>
                <div className="border-t border-brand-ink/10 bg-white py-3.5 text-center">
                  <a
                    href="#share"
                    onClick={() => setFeaturesOpen(false)}
                    className="inline-flex items-center gap-2 rounded-full border border-brand-violet/50 px-6 py-2 text-sm font-bold text-brand-violet transition hover:bg-brand-violet hover:text-white">
                    Upload a file now
                    <ArrowRight className="h-4 w-4" />
                  </a>
                </div>
              </div>
            )}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <a
              href="#dashboard"
              className="hidden text-sm font-bold text-brand-ink/80 transition hover:text-brand-violet sm:inline-flex">
              My files
            </a>
            <a
              href="#share"
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-ink px-3.5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-brand-violet sm:gap-2 sm:px-5 sm:text-sm">
              Start sharing
            </a>
            <button
              type="button"
              onClick={() => setMobileOpen((open) => !open)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav"
              aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-brand-ink/10 bg-white/80 text-brand-ink transition hover:bg-white lg:hidden">
              {mobileOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav
            id="mobile-nav"
            aria-label="Mobile navigation"
            className="absolute inset-x-3 top-full z-40 rounded-2xl border border-brand-ink/10 bg-white p-2 shadow-[0_34px_80px_-32px_rgba(51,49,47,0.5)] lg:hidden">
            {MOBILE_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-between rounded-xl px-4 py-3 text-sm font-bold text-brand-ink transition hover:bg-brand-mist">
                {link.label}
                <ArrowRight className="h-4 w-4 text-brand-ink/35" />
              </a>
            ))}
            <a
              href="#share"
              onClick={() => setMobileOpen(false)}
              className="mt-1 flex items-center justify-center gap-2 rounded-xl bg-brand-violet px-4 py-3 text-sm font-bold text-white transition hover:bg-brand-violet-dark">
              <Upload className="h-4 w-4" />
              Upload files or a folder
            </a>
          </nav>
        )}
      </header>

      <main className="relative mx-auto max-w-7xl px-4 pb-10 sm:px-8">
        <section className="grid grid-cols-1 gap-7 pt-3 pb-2 lg:grid-cols-12 lg:items-stretch lg:gap-9 lg:pt-6">
          <div className="order-2 flex min-w-0 flex-col lg:order-1 lg:col-span-7 lg:justify-end lg:pb-14">
            {lastCreated && (
              <ShareResult
                key={lastCreated[0]?.batchId || lastCreated[0]?._id || "share-result"}
                share={lastCreated}
                onDismiss={clearLastCreated}
              />
            )}

            <div
              className={`relative overflow-hidden rounded-2xl bg-brand-ink px-6 py-7 text-white shadow-[0_34px_70px_-38px_rgba(51,49,47,0.85)] sm:px-10 sm:py-10 ${
                lastCreated ? "mt-5" : ""
              }`}>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 -right-16 h-64 w-64 rounded-full bg-brand-violet/40 blur-3xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-brand-lavender/20 blur-3xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-8 right-10 h-3 w-3 rounded-full bg-brand-yellow"
              />

              <div className="relative">
                <h1 className="max-w-xl text-[1.9rem] leading-[1.1] font-extrabold tracking-tight sm:text-4xl lg:text-[2.9rem]">
                  Files ready, set,{" "}
                  <span className="text-brand-yellow">share.</span>
                </h1>

                <div className="mt-10 flex items-end justify-between gap-4 sm:mt-20 sm:gap-6">
                  <p className="max-w-md text-sm leading-relaxed text-white/70 sm:text-base">
                    Skip the sign-up. Upload files or a whole folder — up to{" "}
                    {MAX_FILE_SIZE_LABEL} each — then send them by email or
                    share a link. Stored securely and deleted automatically
                    after {RETENTION_DAYS_LABEL}.
                  </p>
                  <a
                    href="#share"
                    aria-label="Go to the upload card"
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-brand-ink shadow-lg transition hover:scale-105 hover:bg-brand-yellow">
                    <ArrowRight className="h-5 w-5" />
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div id="share" className="order-1 min-w-0 scroll-mt-24 lg:order-2 lg:col-span-5">
            <ShareWidget
              activeCount={files.length}
              uploading={uploading}
              progress={progress}
              success={success}
              error={error}
              onUpload={uploadFiles}
              jobs={jobs}
              currentJob={currentJob}
              onCancelJob={cancelJob}
              onCancelAll={cancelAll}
              onRetryJob={retryJob}
              onRetryFailed={retryFailed}
              onClearFinished={clearFinished}
            />
          </div>
        </section>

        <section id="how-it-works" className="mt-10 scroll-mt-24">
          <div className="grid gap-3 rounded-2xl border border-brand-ink/5 bg-white/75 p-4 shadow-[0_22px_55px_-45px_rgba(51,49,47,0.5)] backdrop-blur sm:grid-cols-3 sm:gap-4 sm:p-5">
            {STEPS.map((step, index) => (
              <div
                key={step.title}
                className="flex items-start gap-3.5 rounded-xl px-1 py-2 sm:px-2">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-yellow/60 text-brand-ink">
                  <step.icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-extrabold tracking-[0.16em] text-brand-violet uppercase">
                    Step 0{index + 1}
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-brand-ink">
                    {step.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-brand-ink/55">
                    {step.text}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section
          id="storage"
          className="mt-10 grid scroll-mt-24 gap-3 sm:grid-cols-3">
          <div className="flex items-center gap-4 rounded-2xl border border-brand-ink/5 bg-white p-4 shadow-[0_20px_50px_-42px_rgba(51,49,47,0.5)] sm:p-5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-yellow text-brand-ink">
              <Share2 className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold tracking-wider text-brand-ink/45 uppercase">
                Active files
              </p>
              <p className="text-3xl font-extrabold text-brand-ink">
                {files.length}
              </p>
              <p className="text-xs text-brand-ink/45">
                {files.length === 1
                  ? "file ready to share"
                  : "files ready to share"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-2xl border border-brand-ink/5 bg-white p-4 shadow-[0_20px_50px_-42px_rgba(51,49,47,0.5)] sm:p-5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-lavender/25 text-brand-violet-dark">
              <HardDrive className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold tracking-wider text-brand-ink/45 uppercase">
                Storage used
              </p>
              <p className="text-3xl font-extrabold text-brand-ink">
                {formatFileSize(totalSize)}
              </p>
              <p className="text-xs text-brand-ink/45">across shared files</p>
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-2xl border border-brand-ink/5 bg-white p-4 shadow-[0_20px_50px_-42px_rgba(51,49,47,0.5)] sm:p-5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-violet/10 text-brand-violet-dark">
              <Hourglass className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold tracking-wider text-brand-ink/45 uppercase">
                Expiring soon
              </p>
              <p className="text-3xl font-extrabold text-brand-ink">
                {expiringSoon}
              </p>
              <p className="text-xs text-brand-ink/45">within the next 2 days</p>
            </div>
          </div>
        </section>

        <section id="dashboard" className="mt-10 scroll-mt-24">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-extrabold tracking-[0.18em] text-brand-violet uppercase">
                Your dashboard
              </p>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-brand-ink sm:text-3xl">
                Your shared files
              </h2>
              <p className="mt-1 text-sm text-brand-ink/55">
                Only files uploaded from this browser appear here. Send one by
                email, copy its share link, or delete it early.
              </p>
            </div>

            {items.length > 0 && (
              <p className="text-sm font-semibold text-brand-ink/50">
                {items.length} active {items.length === 1 ? "file" : "files"}
                {files.length > 0 && ` · ${formatFileSize(totalSize)} stored`}
              </p>
            )}
          </div>

          <div className="relative mt-5 overflow-hidden rounded-2xl border border-brand-ink/5 bg-white shadow-[0_24px_60px_-45px_rgba(51,49,47,0.5)]">
            {loading && !uploading && (
              <div className="absolute inset-x-0 top-0 flex justify-center pt-2">
                <div className="loader w-4" />
              </div>
            )}

            {items.length === 0 ? (
              <div className="flex flex-col items-center px-6 py-16 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-yellow/70 text-brand-ink">
                  <FolderOpen className="h-8 w-8" />
                </span>
                <p className="mt-4 text-xl font-bold text-brand-ink">
                  Nothing shared yet
                </p>
                <p className="mt-1 max-w-sm text-sm text-brand-ink/55">
                  Upload files or a folder in the card above, then send them by
                  email or copy your ShareGB links.
                </p>
              </div>
            ) : (
              <>
                <div className="hidden grid-cols-12 items-center gap-3 border-b border-brand-ink/10 bg-brand-mist/70 px-5 py-3 text-[11px] font-extrabold tracking-wider text-brand-ink/45 uppercase xl:grid">
                  <span className="col-span-4">Name</span>
                  <span className="col-span-1">Size</span>
                  <span className="col-span-2">Uploaded</span>
                  <span className="col-span-2">Expires</span>
                  <span className="col-span-3 text-right">Actions</span>
                </div>

                <div>
                  {items.map((file) => (
                    <FileCard
                      key={file._id}
                      file={file}
                      openModal={openModal}
                      onEmail={setEmailFile}
                      batchCount={
                        file.batchId ? (batchCounts.get(file.batchId) ?? 0) : 0
                      }
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        </section>

        <footer className="mt-10 flex flex-col items-center gap-3 text-center">
          <div className="inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-full border border-brand-ink/10 bg-white/70 px-4 py-2 text-xs font-semibold text-brand-ink/60">
            <ShieldCheck className="h-3.5 w-3.5 text-brand-violet" />
            Private to this browser
            <span className="text-brand-ink/25">•</span>
            Auto-deleted after {RETENTION_DAYS_LABEL}
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-[10px] font-bold tracking-[0.16em] text-brand-ink/35 uppercase">
              A product of
            </span>
            <img
              src="/brand/mg-world.svg"
              alt="MG World"
              className="h-8 w-auto opacity-80"
            />
          </div>
          <p className="text-xs text-brand-ink/40">
            Share responsibly. Only upload content you have the right to share.
          </p>
        </footer>

        <DeleteModal
          isOpen={isOpen}
          onClose={() => setIsOpen(false)}
          onConfirm={handleDeleteConfirm}
        />

        <EmailShareModal file={emailFile} onClose={() => setEmailFile(null)} />
      </main>
    </div>
  );
};

export default Home;
