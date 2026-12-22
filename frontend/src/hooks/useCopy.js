import { useEffect, useRef, useState } from "react";
import { copyToClipboard } from "../utils/clipboard";

const useCopy = () => {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const timer = useRef(null);

  useEffect(() => {
    return () => clearTimeout(timer.current);
  }, []);

  const copy = async (text) => {
    try {
      await copyToClipboard(text);
      setCopied(true);
      setFailed(false);
    } catch {
      setCopied(false);
      setFailed(true);
    }

    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setCopied(false);
      setFailed(false);
    }, 2000);
  };

  return { copied, failed, copy };
};

export default useCopy;
