import axios from "axios";
import { API, SHARE_API, UPLOAD_CONCURRENCY } from "../config";
import { getOwnerToken, OWNER_TOKEN_HEADER } from "../utils/ownerToken";

axios.defaults.headers.common[OWNER_TOKEN_HEADER] = getOwnerToken();

const errorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;

const RETRY_DELAYS_MS = [600, 1600];

export const UPLOAD_CANCELLED = "UPLOAD_CANCELLED";

export const isUploadCancelled = (error) =>
  Boolean(
    error?.cancelled ||
      error?.code === UPLOAD_CANCELLED ||
      error?.code === "ERR_CANCELED" ||
      error?.name === "CanceledError" ||
      error?.name === "AbortError",
  );

const createCancelledError = () => {
  const error = new Error("Upload cancelled.");
  error.code = UPLOAD_CANCELLED;
  error.cancelled = true;
  return error;
};

const wait = (ms, signal) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(createCancelledError());
      return;
    }

    const onAbort = () => {
      clearTimeout(timer);
      reject(createCancelledError());
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);

    signal?.addEventListener("abort", onAbort, { once: true });
  });

const uploadPart = (url, blob, { onProgress, signal } = {}) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(createCancelledError());
      return;
    }

    const xhr = new XMLHttpRequest();
    let settled = false;

    const cleanup = () => signal?.removeEventListener("abort", handleAbort);
    const settle = (callback, value) => {
      if (settled) return;
      settled = true;
      cleanup();
      callback(value);
    };

    function handleAbort() {
      xhr.abort();
      settle(reject, createCancelledError());
    }

    xhr.open("PUT", url, true);
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.timeout = 30 * 60 * 1000;

    xhr.upload.onprogress = (event) => {
      if (!settled && event.lengthComputable) onProgress?.(event.loaded);
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        settle(resolve);
        return;
      }

      let detail = "";
      try {
        const parsed = JSON.parse(xhr.responseText);
        detail = parsed?.message || parsed?.Message || "";
      } catch {
        // Storage error responses are not always JSON.
      }

      settle(
        reject,
        new Error(
          detail ||
            `The upload service rejected a file part (HTTP ${xhr.status}). Please try again.`,
        ),
      );
    };

    xhr.onerror = () =>
      settle(
        reject,
        new Error(
          "Upload failed while sending the file. Check your connection and try again.",
        ),
      );
    xhr.ontimeout = () =>
      settle(reject, new Error("Upload timed out. Please try again."));
    xhr.onabort = () => settle(reject, createCancelledError());

    signal?.addEventListener("abort", handleAbort, { once: true });

    if (signal?.aborted) {
      handleAbort();
      return;
    }

    xhr.send(blob);
  });

const uploadPartWithRetry = async (url, blob, onProgress, onRetry, signal) => {
  let lastError;

  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
    if (signal?.aborted) throw createCancelledError();

    try {
      await uploadPart(url, blob, { onProgress, signal });
      return;
    } catch (error) {
      lastError = error;
      if (isUploadCancelled(error) || signal?.aborted) {
        throw createCancelledError();
      }

      if (attempt < RETRY_DELAYS_MS.length) {
        onRetry?.();
        await wait(RETRY_DELAYS_MS[attempt], signal);
      }
    }
  }

  throw lastError;
};

/**
 * Uploads a file (up to 3 GB) straight from the browser to secure object
 * storage using presigned multipart URLs. Supports cancelling in flight via
 * an AbortSignal, custom retention (3, 5, or 7 days), and folder path metadata.
 */
export const uploadFile = async (
  file,
  { onProgress, signal, retentionDays, relativePath, batchId } = {},
) => {
  if (signal?.aborted) throw createCancelledError();

  let session;

  try {
    session = await axios.post(
      `${API}/upload/initiate`,
      {
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type || "application/octet-stream",
        retentionDays,
        relativePath: relativePath || null,
        batchId: batchId || undefined,
      },
      { signal },
    );
  } catch (error) {
    if (isUploadCancelled(error) || signal?.aborted) {
      throw createCancelledError();
    }
    throw new Error(errorMessage(error, "Upload failed!"), { cause: error });
  }

  const { fileId, key, uploadId, partSize, partUrls } = session.data.data;
  const loadedByPart = new Map();
  let lastPercent = 0;

  const reportProgress = () => {
    let loaded = 0;
    for (const value of loadedByPart.values()) loaded += value;

    const percent = Math.min(99, Math.floor((loaded / file.size) * 100));
    if (percent !== lastPercent) {
      lastPercent = percent;
      onProgress?.(percent);
    }
  };

  try {
    const queue = [...partUrls];
    let failure = null;

    const worker = async () => {
      while (queue.length > 0 && !failure && !signal?.aborted) {
        const part = queue.shift();
        const start = (part.partNumber - 1) * partSize;
        const end = Math.min(start + partSize, file.size);
        const blob = file.slice(start, end);

        try {
          await uploadPartWithRetry(
            part.url,
            blob,
            (loaded) => {
              loadedByPart.set(part.partNumber, Math.min(loaded, blob.size));
              reportProgress();
            },
            () => loadedByPart.set(part.partNumber, 0),
            signal,
          );
          loadedByPart.set(part.partNumber, blob.size);
          reportProgress();
        } catch (error) {
          failure = failure || error;
        }
      }
    };

    await Promise.all(
      Array.from(
        { length: Math.min(UPLOAD_CONCURRENCY, partUrls.length) },
        () => worker(),
      ),
    );

    if (signal?.aborted) throw createCancelledError();
    if (failure) throw failure;

    const completed = await axios.post(
      `${API}/upload/complete`,
      { fileId, uploadId, key },
      { signal },
    );

    onProgress?.(100);

    return completed.data;
  } catch (error) {
    await axios
      .post(`${API}/upload/abort`, { fileId, uploadId, key })
      .catch(() => {});

    if (isUploadCancelled(error) || signal?.aborted) {
      throw createCancelledError();
    }

    throw new Error(errorMessage(error, "Upload failed!"), { cause: error });
  }
};

export const getFiles = async () => {
  const res = await axios.get(API);
  return res.data;
};

export const deleteFile = async (id, code) => {
  await axios.delete(`${API}/${id}`, {
    data: { code },
  });
};

export const sendFileEmail = async (id, { to, message }) => {
  const res = await axios.post(`${API}/${id}/email`, { to, message });
  return res.data;
};

export const sendBatchEmail = async (batchId, { to, message }) => {
  const res = await axios.post(`${API}/batch/${batchId}/email`, { to, message });
  return res.data;
};

export const getSharedItem = async (id) => {
  const res = await axios.get(`${SHARE_API}/${id}`);
  return res.data;
};
