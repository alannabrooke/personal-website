"use client";

import ErrorScreen from "./error";

/** Shown when the root layout itself fails. It replaces the whole document, so it brings its own. */
export default function GlobalError(props: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0 }}>
        <title>Something went wrong</title>
        <ErrorScreen {...props} />
      </body>
    </html>
  );
}
