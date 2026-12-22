import { useEffect, useState } from "react";
import {
  uploadFile as uploadFileRequest,
  getFiles,
  deleteFile,
} from "./../services/fileServices";

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;

const useFiles = () => {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [lastCreated, setLastCreated] = useState(null);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState(null);

  const fetchFiles = async () => {
    try {
      setLoading(true);
      setError(null);

      const filesData = await getFiles();
      setFiles(filesData?.data?.files ?? []);
    } catch (error) {
      setError(getErrorMessage(error, "Failed to fetch shared files!"));
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async (file) => {
    try {
      setUploading(true);
      setProgress(0);
      setError(null);
      setSuccess("");

      const data = await uploadFileRequest(file, setProgress);
      const uploadedFile = data.data.file;

      setFiles((prev) => [
        uploadedFile,
        ...prev.filter((item) => item._id !== uploadedFile._id),
      ]);
      setLastCreated({
        item: { ...uploadedFile, deleteCode: data.data.deleteCode },
      });
      setProgress(100);
      setSuccess(
        "File uploaded to Cloudflare R2! Send it by email or copy the link.",
      );
    } catch (error) {
      setProgress(0);
      setError(getErrorMessage(error, "Upload failed!"));
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id, code) => {
    try {
      setLoading(true);
      setError(null);
      setSuccess("");

      await deleteFile(id, code);
      setFiles((prev) => prev.filter((item) => item._id !== id));
      setLastCreated((prev) => (prev?.item?._id === id ? null : prev));
      setSuccess("File deleted from Cloudflare R2!");
      return { ok: true };
    } catch (error) {
      const message = getErrorMessage(error, "Delete failed!");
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
      } catch (error) {
        if (active)
          setError(getErrorMessage(error, "Failed to fetch shared files!"));
      }
    };

    loadFiles();

    return () => {
      active = false;
    };
  }, []);

  return {
    files,
    loading,
    uploading,
    progress,
    lastCreated,
    success,
    error,
    uploadFile: handleUpload,
    getFiles: fetchFiles,
    deleteItem: handleDelete,
    clearLastCreated: () => setLastCreated(null),
  };
};

export default useFiles;
