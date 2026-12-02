"use client";

import { useEffect, type CSSProperties } from "react";

// This screen can replace the desktop or a plain page, and global-error.tsx shows it with no
// stylesheet at all, so it carries its own styles.
const screen: CSSProperties = {
  minHeight: "100dvh",
  display: "grid",
  placeItems: "center",
  padding: 24,
  background: "#142c42",
  color: "#f4f6f8",
  font: '16px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
};
const button: CSSProperties = {
  font: "inherit",
  fontWeight: 600,
  padding: "8px 16px",
  borderRadius: 999,
  border: "1px solid rgba(255,255,255,.55)",
  background: "transparent",
  color: "inherit",
  cursor: "pointer",
};
const primary: CSSProperties = { ...button, background: "#f4f6f8", borderColor: "#f4f6f8", color: "#142c42" };

/** Forgets what the desktop saved in this browser, in case a saved value is what keeps breaking it. */
function resetSavedData() {
  try {
    Object.keys(localStorage).filter((key) => key.startsWith("portfolio")).forEach((key) => localStorage.removeItem(key));
  } catch {
    // Storage is blocked, so nothing was saved in the first place.
  }
  window.location.reload();
}

export default function ErrorScreen({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main style={screen}>
      <div style={{ maxWidth: 440, textAlign: "center" }}>
        <h1 style={{ margin: 0, fontSize: 28, lineHeight: 1.2 }}>Something went wrong</h1>
        <p style={{ margin: "12px 0 24px", opacity: 0.9 }}>
          The page hit an error it could not recover from. Trying again usually fixes it.
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center" }}>
          <button type="button" style={primary} onClick={() => retry()}>Try again</button>
          <button type="button" style={button} onClick={() => window.location.reload()}>Reload the page</button>
          <button type="button" style={button} onClick={resetSavedData}>Reset saved settings</button>
        </div>
      </div>
    </main>
  );
}
