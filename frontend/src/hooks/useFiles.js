import { useEffect, useState } from "react";
import {
  uploadFile,
  getFiles,
  deleteFile,
  getLinks,
  createLink,
  deleteLink,
} from "./../services/fileServices";

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;

const useFiles = () => {
  const [files, setFiles] = useState([]);
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [sharingLink, setSharingLink] = useState(false);
  const [progress, setProgress] = useState(0);
  const [lastCreated, setLastCreated] = useState(null);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState(null);

  const fetchFiles = async () => {
    try {
      setLoading(true);
      setError(null);

      const [filesData, linksData] = await Promise.all([getFiles(), getLinks()]);
      setFiles(filesData?.data?.files ?? []);
      setLinks(linksData?.data?.links ?? []);
    } catch (error) {
      setError(getErrorMessage(error, "Failed to fetch shared items!"));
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

      const data = await uploadFile(file, setProgress);
      const uploadedFile = data.data.file;

      setFiles((prev) => [
        uploadedFile,
        ...prev.filter((item) => item._id !== uploadedFile._id),
      ]);
      setLastCreated({
        kind: "file",
        item: { ...uploadedFile, deleteCode: data.data.deleteCode },
      });
      setProgress(100);
      setSuccess("File uploaded to Cloudflare R2! Copy the link to share it.");
    } catch (error) {
      setProgress(0);
      setError(getErrorMessage(error, "Upload failed!"));
    } finally {
      setUploading(false);
    }
  };

  const handleShareLink = async ({ url, title }) => {
    try {
      setSharingLink(true);
      setError(null);
      setSuccess("");

      const data = await createLink({ url, title });
      const sharedLink = data.data.link;

      setLinks((prev) => [
        sharedLink,
        ...prev.filter((item) => item._id !== sharedLink._id),
      ]);
      setLastCreated({
        kind: "link",
        item: { ...sharedLink, deleteCode: data.data.deleteCode },
      });
      setSuccess("Share link created! Copy the link to send it.");

      return true;
    } catch (error) {
      setError(getErrorMessage(error, "Could not create share link!"));
      return false;
    } finally {
      setSharingLink(false);
    }
  };

  const handleDelete = async (kind, id, code) => {
    try {
      setLoading(true);
      setError(null);
      setSuccess("");

      if (kind === "link") {
        await deleteLink(id, code);
        setLinks((prev) => prev.filter((item) => item._id !== id));
      } else {
        await deleteFile(id, code);
        setFiles((prev) => prev.filter((item) => item._id !== id));
      }

      setLastCreated((prev) =>
        prev?.item?._id === id && prev?.kind === kind ? null : prev,
      );
      setSuccess(
        kind === "link"
          ? "Shared link deleted successfully!"
          : "File and share link deleted from Cloudflare R2!",
      );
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

    const loadItems = async () => {
      try {
        const [filesData, linksData] = await Promise.all([
          getFiles(),
          getLinks(),
        ]);
        if (!active) return;
        setFiles(filesData?.data?.files ?? []);
        setLinks(linksData?.data?.links ?? []);
      } catch (error) {
        if (active)
          setError(getErrorMessage(error, "Failed to fetch shared items!"));
      }
    };

    loadItems();

    return () => {
      active = false;
    };
  }, []);

  return {
    files,
    links,
    loading,
    uploading,
    sharingLink,
    progress,
    lastCreated,
    success,
    error,
    uploadFile: handleUpload,
    shareLink: handleShareLink,
    getFiles: fetchFiles,
    deleteItem: handleDelete,
    clearLastCreated: () => setLastCreated(null),
  };
};

export default useFiles;
