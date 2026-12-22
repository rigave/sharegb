import axios from "axios";
import { API, SHARE_API, UPLOAD_CONCURRENCY } from "../config";
import { getOwnerToken, OWNER_TOKEN_HEADER } from "../utils/ownerToken";

axios.defaults.headers.common[OWNER_TOKEN_HEADER] = getOwnerToken();

const errorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;

const RETRY_DELAYS_MS = [600, 1600];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const uploadPart = (url, blob, onProgress) =>
  new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    xhr.open("PUT", url, true);
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.timeout = 30 * 60 * 1000;

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded);
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
        return;
      }

      let detail = "";
      try {
        const parsed = JSON.parse(xhr.responseText);
        detail = parsed?.message || parsed?.Message || "";
      } catch {
        // Storage error responses are not always JSON.
      }

      reject(
        new Error(
          detail ||
            `The upload service rejected a file part (HTTP ${xhr.status}). Please try again.`,
        ),
      );
    };

    xhr.onerror = () =>
      reject(
        new Error(
          "Upload failed while sending the file. Check your connection and try again.",
        ),
      );
    xhr.ontimeout = () =>
      reject(new Error("Upload timed out. Please try again."));
    xhr.onabort = () => reject(new Error("Upload cancelled."));

    xhr.send(blob);
  });

const uploadPartWithRetry = async (url, blob, onProgress, onRetry) => {
  let lastError;

  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
    try {
      await uploadPart(url, blob, onProgress);
      return;
    } catch (error) {
      lastError = error;

      if (attempt < RETRY_DELAYS_MS.length) {
        onRetry?.();
        await sleep(RETRY_DELAYS_MS[attempt]);
      }
    }
  }

  throw lastError;
};

/**
 * Uploads a file of any type (up to 3 GB) straight from the browser to secure
 * object storage using presigned multipart URLs. The API only signs the part
 * URLs and finalises the upload, so large files never pass through the Node
 * server. Parts upload in parallel and failed parts retry automatically.
 */
export const uploadFile = async (file, onUploadProgress) => {
  const session = await axios.post(`${API}/upload/initiate`, {
    fileName: file.name,
    fileSize: file.size,
    mimeType: file.type || "application/octet-stream",
  });

  const { fileId, key, uploadId, partSize, partUrls } = session.data.data;
  const loadedByPart = new Map();
  let lastPercent = 0;

  const reportProgress = () => {
    let loaded = 0;
    for (const value of loadedByPart.values()) loaded += value;

    const percent = Math.min(99, Math.floor((loaded / file.size) * 100));
    if (percent !== lastPercent) {
      lastPercent = percent;
      onUploadProgress?.(percent);
    }
  };

  try {
    const queue = [...partUrls];
    let failure = null;

    const worker = async () => {
      while (queue.length > 0 && !failure) {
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

    if (failure) throw failure;

    const completed = await axios.post(`${API}/upload/complete`, {
      fileId,
      uploadId,
      key,
    });

    onUploadProgress?.(100);

    return completed.data;
  } catch (error) {
    await axios
      .post(`${API}/upload/abort`, { fileId, uploadId, key })
      .catch(() => {});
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

export const getSharedItem = async (id) => {
  const res = await axios.get(`${SHARE_API}/${id}`);
  return res.data;
};
