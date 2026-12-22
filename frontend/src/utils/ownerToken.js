const STORAGE_KEY = "sharegb.owner.token";
const TOKEN_PATTERN = /^[a-f0-9]{64}$/i;

let memoryToken = "";

const createToken = () => {
  const bytes = new Uint8Array(32);

  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }

  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
};

const readStoredToken = () => {
  if (typeof window === "undefined") return "";

  for (const storage of [window.localStorage, window.sessionStorage]) {
    try {
      const stored = storage.getItem(STORAGE_KEY);
      if (TOKEN_PATTERN.test(stored ?? "")) return stored.toLowerCase();
    } catch {
      // Storage can be blocked in hardened or private browser modes.
    }
  }

  return "";
};

const storeToken = (token) => {
  if (typeof window === "undefined") return;

  for (const storage of [window.localStorage, window.sessionStorage]) {
    try {
      storage.setItem(STORAGE_KEY, token);
    } catch {
      // The in-memory token still works for this tab.
    }
  }
};

/**
 * A private, per-browser key that lets the dashboard show only the files this
 * browser uploaded. It is never displayed to the user and requires no account.
 * If localStorage is blocked, an in-memory key still keeps the session working.
 */
export const getOwnerToken = () => {
  if (memoryToken) return memoryToken;

  const stored = readStoredToken();
  if (stored) {
    memoryToken = stored;
    return memoryToken;
  }

  memoryToken = createToken();
  storeToken(memoryToken);
  return memoryToken;
};

export const OWNER_TOKEN_HEADER = "X-Owner-Token";
