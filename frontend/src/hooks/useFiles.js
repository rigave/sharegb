import { useEffect, useRef, useState } from "react";
import {
  deleteFile,
  getFiles,
  isUploadCancelled,
  uploadFile as uploadFileRequest,
} from "./../services/fileServices";
import { DEFAULT_RETENTION_DAYS } from "./../config";

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;

let jobSequence = 0;
const nextJobId = () => `job-${Date.now()}-${(jobSequence += 1)}`;

const useFiles = () => {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [jobs, setJobs] = useState([]);
  const [lastCreated, setLastCreated] = useState(null);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState(null);

  const jobsRef = useRef([]);
  const controllersRef = useRef(new Map());
  const processingRef = useRef(false);
  const batchItemsRef = useRef([]);
  const batchIdRef = useRef(null);

  const commitJobs = (updater) => {
    const next =
      typeof updater === "function" ? updater(jobsRef.current) : updater;
    jobsRef.current = next;
    setJobs(next);
  };

  const updateJob = (id, patch) => {
    commitJobs((current) =>
      current.map((job) => (job.id === id ? { ...job, ...patch } : job)),
    );
  };

  const summarizeQueue = () => {
    const current = jobsRef.current;
    if (current.length === 0) return;

    const completed = current.filter((job) => job.status === "completed").length;
    const failed = current.filter((job) => job.status === "error").length;
    const cancelled = current.filter((job) => job.status === "cancelled").length;

    if (completed === 0 && failed === 0 && cancelled === 0) return;

    if (failed === 0 && cancelled === 0) {
      if (completed === 1) {
        setSuccess("File uploaded! Send it by email or copy the link.");
      } else {
        setSuccess(
          `${completed} files uploaded! Send them by email or copy the link.`,
        );
      }
      setError(null);
      return;
    }

    if (completed > 0) {
      setSuccess(
        `${completed} of ${current.length} files uploaded. Check the queue below for the rest.`,
      );
    } else {
      setSuccess("");
    }

    if (failed > 0) {
      setError(
        `${failed} file${failed === 1 ? "" : "s"} failed to upload. Use Retry to try again.`,
      );
    } else if (cancelled > 0) {
      setError("Upload cancelled.");
    } else {
      setError(null);
    }
  };

  const processQueue = async () => {
    if (processingRef.current) return;
    processingRef.current = true;
    let handled = false;

    try {
      while (true) {
        const job = jobsRef.current.find((item) => item.status === "queued");
        if (!job) break;

        handled = true;
        const controller = new AbortController();
        controllersRef.current.set(job.id, controller);
        updateJob(job.id, { status: "uploading", progress: 0, error: null });

        try {
          const data = await uploadFileRequest(job.file, {
            retentionDays: job.retentionDays,
            relativePath: job.relativePath,
            batchId: batchIdRef.current,
            signal: controller.signal,
            onProgress: (percent) => {
              updateJob(job.id, { progress: percent });
            },
          });

          const uploadedFile = data.data.file;
          const item = { ...uploadedFile, deleteCode: data.data.deleteCode };

          if (uploadedFile.batchId) {
            batchIdRef.current = uploadedFile.batchId;
          }
          batchItemsRef.current = [...batchItemsRef.current, item];
          setLastCreated([...batchItemsRef.current]);
          setFiles((prev) => [
            uploadedFile,
            ...prev.filter((existing) => existing._id !== uploadedFile._id),
          ]);
          updateJob(job.id, {
            status: "completed",
            progress: 100,
            uploadedFile,
          });
        } catch (uploadError) {
          if (controller.signal.aborted || isUploadCancelled(uploadError)) {
            updateJob(job.id, {
              status: "cancelled",
              progress: 0,
              error: "Upload cancelled.",
            });
          } else {
            updateJob(job.id, {
              status: "error",
              progress: 0,
              error: getErrorMessage(uploadError, "Upload failed!"),
            });
          }
        } finally {
          controllersRef.current.delete(job.id);
        }
      }
    } finally {
      processingRef.current = false;

      if (jobsRef.current.some((item) => item.status === "queued")) {
        processQueue();
      } else if (handled) {
        summarizeQueue();
      }
    }
  };

  const enqueueFiles = (
    entries,
    { retentionDays = DEFAULT_RETENTION_DAYS } = {},
  ) => {
    if (!entries?.length) return;

    const newJobs = entries.map(({ file, relativePath }) => ({
      id: nextJobId(),
      file,
      name: file.name,
      size: file.size,
      type: file.type || "",
      relativePath: relativePath || null,
      retentionDays,
      status: "queued",
      progress: 0,
      error: null,
    }));

    const startingNewBatch = !processingRef.current;

    if (startingNewBatch) {
      batchItemsRef.current = [];
      batchIdRef.current = null;
      setLastCreated(null);
    }

    commitJobs((current) => [...(startingNewBatch ? [] : current), ...newJobs]);
    setError(null);
    setSuccess("");
    processQueue();
  };

  const cancelJob = (id) => {
    const job = jobsRef.current.find((item) => item.id === id);
    if (!job) return;

    if (job.status === "queued") {
      updateJob(id, {
        status: "cancelled",
        progress: 0,
        error: "Upload cancelled.",
      });
      return;
    }

    if (job.status === "uploading") {
      controllersRef.current.get(id)?.abort();
    }
  };

  const cancelAll = () => {
    const active = jobsRef.current.filter(
      (job) => job.status === "queued" || job.status === "uploading",
    );
    if (active.length === 0) return;

    commitJobs((current) =>
      current.map((job) =>
        job.status === "queued"
          ? {
              ...job,
              status: "cancelled",
              progress: 0,
              error: "Upload cancelled.",
            }
          : job,
      ),
    );

    for (const job of active) {
      if (job.status === "uploading") {
        controllersRef.current.get(job.id)?.abort();
      }
    }
  };

  const retryJob = (id) => {
    const job = jobsRef.current.find((item) => item.id === id);
    if (!job || (job.status !== "error" && job.status !== "cancelled")) return;

    commitJobs((current) =>
      current.map((item) =>
        item.id === id
          ? { ...item, status: "queued", progress: 0, error: null }
          : item,
      ),
    );
    setError(null);
    setSuccess("");
    processQueue();
  };

  const retryFailed = () => {
    const retryable = jobsRef.current.some(
      (job) => job.status === "error" || job.status === "cancelled",
    );
    if (!retryable) return;

    commitJobs((current) =>
      current.map((job) =>
        job.status === "error" || job.status === "cancelled"
          ? { ...job, status: "queued", progress: 0, error: null }
          : job,
      ),
    );
    setError(null);
    setSuccess("");
    processQueue();
  };

  const clearFinished = () => {
    commitJobs((current) =>
      current.filter(
        (job) => job.status === "queued" || job.status === "uploading",
      ),
    );
    setError(null);
  };

  const handleDelete = async (id, code) => {
    try {
      setLoading(true);
      setError(null);
      setSuccess("");

      await deleteFile(id, code);
      setFiles((prev) => prev.filter((item) => item._id !== id));
      batchItemsRef.current = batchItemsRef.current.filter(
        (item) => item._id !== id,
      );
      setLastCreated((prev) => {
        if (!Array.isArray(prev)) return prev;
        const next = prev.filter((item) => item._id !== id);
        return next.length > 0 ? next : null;
      });
      setSuccess("File deleted!");
      return { ok: true };
    } catch (deleteError) {
      const message = getErrorMessage(deleteError, "Delete failed!");
      setError(message);
      return { ok: false, message };
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (success || error) {
      const timer = setTimeout(() => {
        setSuccess("");
        setError(null);
      }, 6000);

      return () => clearTimeout(timer);
    }
  }, [success, error]);

  useEffect(() => {
    let active = true;

    const loadFiles = async () => {
      try {
        const filesData = await getFiles();
        if (!active) return;
        setFiles(filesData?.data?.files ?? []);
      } catch (loadError) {
        if (active)
          setError(getErrorMessage(loadError, "Failed to fetch shared files!"));
      }
    };

    loadFiles();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const controllers = controllersRef.current;
    return () => {
      controllers.forEach((controller) => controller.abort());
    };
  }, []);

  const uploading = jobs.some(
    (job) => job.status === "uploading" || job.status === "queued",
  );
  const totalBytes = jobs.reduce((sum, job) => sum + job.size, 0);
  const uploadedBytes = jobs.reduce((sum, job) => {
    if (job.status === "completed") return sum + job.size;
    if (job.status === "uploading") {
      return sum + Math.round((job.size * job.progress) / 100);
    }
    return sum;
  }, 0);
  const progress =
    totalBytes > 0
      ? Math.min(100, Math.floor((uploadedBytes / totalBytes) * 100))
      : 0;
  const currentJob = jobs.find((job) => job.status === "uploading") ?? null;

  return {
    files,
    loading,
    uploading,
    progress,
    jobs,
    currentJob,
    lastCreated,
    success,
    error,
    uploadFiles: enqueueFiles,
    cancelJob,
    cancelAll,
    retryJob,
    retryFailed,
    clearFinished,
    deleteItem: handleDelete,
    clearLastCreated: () => setLastCreated(null),
  };
};

export default useFiles;
