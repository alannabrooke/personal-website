"use client";

import { catchError, type ErrorInfo } from "next/error";
import { useEffect } from "react";

function useReport(error: unknown) {
  useEffect(() => {
    console.error(error);
  }, [error]);
}

/**
 * For the parts around the windows (menu bar, dock, widgets, Launchpad): if one breaks it
 * disappears and the rest of the desktop keeps working.
 */
export const QuietBoundary = catchError(function Hidden(_props: object, { error }: ErrorInfo) {
  useReport(error);
  return null;
});

/**
 * For a layer that covers the desktop (the app grid). If it breaks or its code will not download,
 * rendering nothing would leave an invisible layer holding everything behind it out of reach,
 * so `onFail` is called to close it.
 */
export const DismissBoundary = catchError(function Dismissed({ onFail }: { onFail: () => void }, { error }: ErrorInfo) {
  useReport(error);
  useEffect(onFail, [onFail]);
  return null;
});

type AppCrashProps = {
  /** The app's name, for the message. */
  name: string;
  /** Runs before the app is drawn again, for example to ask for its code once more. */
  onRetry?: () => void;
  onClose: () => void;
};

/** Around each window's app: a crash, or code that would not download, stays inside its own window. */
export const AppBoundary = catchError(function AppCrash({ name, onRetry, onClose }: AppCrashProps, { error, reset }: ErrorInfo) {
  useReport(error);
  return (
    <div role="alert" className="app-crash">
      <p className="app-crash-title">{name} stopped working</p>
      <p>Nothing else on the desktop is affected. You can try again, or close this window.</p>
      <div className="app-crash-actions">
        <button
          type="button"
          onClick={() => {
            onRetry?.();
            reset();
          }}
        >
          Try again
        </button>
        <button type="button" onClick={onClose}>Close</button>
      </div>
    </div>
  );
});

/** Shown in a window while its app downloads. It waits a moment first, so a quick load never flashes. */
export function AppLoading({ name }: { name: string }) {
  return (
    <div role="status" className="app-loading">
      <span aria-hidden="true" className="app-loading-ring" />
      <span className="sr-only">Loading {name}</span>
    </div>
  );
}
