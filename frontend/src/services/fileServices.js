import axios from "axios";
import {
  API,
  LINKS_API,
  SHARE_API,
  UPLOAD_CONCURRENCY,
} from "../config";

const errorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;

const uploadPart = (url, blob, onProgress) =>
  new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    xhr.open("PUT", url, true);
    xhr.setRequestHeader("Content-Type", "application/octet-stream");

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
        // R2 error responses are not always JSON.
      }

      reject(
        new Error(
          detail ||
            `Cloudflare R2 rejected part upload (HTTP ${xhr.status}). Check your bucket CORS settings.`,
        ),
      );
    };

    xhr.onerror = () =>
      reject(
        new Error(
          "Upload failed while sending to Cloudflare R2. Check your connection and bucket CORS settings.",
        ),
      );
    xhr.ontimeout = () => reject(new Error("Upload timed out. Please try again."));
    xhr.onabort = () => reject(new Error("Upload cancelled."));

    xhr.send(blob);
  });

/**
 * Uploads a file of any type (up to 3 GB) straight from the browser to
 * Cloudflare R2 using a presigned multipart upload. The API only signs the
 * part URLs and finalises the upload, so large files never pass through the
 * Node server.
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
          await uploadPart(part.url, blob, (loaded) => {
            loadedByPart.set(part.partNumber, Math.min(loaded, blob.size));
            reportProgress();
          });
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

export const getLinks = async () => {
  const res = await axios.get(LINKS_API);
  return res.data;
};

export const createLink = async ({ url, title }) => {
  const res = await axios.post(LINKS_API, { url, title });
  return res.data;
};

export const deleteLink = async (id, code) => {
  await axios.delete(`${LINKS_API}/${id}`, {
    data: { code },
  });
};

export const getSharedItem = async (id) => {
  const res = await axios.get(`${SHARE_API}/${id}`);
  return res.data;
};
