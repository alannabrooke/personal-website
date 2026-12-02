import { lazy, useState, type ComponentType } from "react";

/** A component whose code is downloaded the first time it renders, or earlier through `preload`. */
export type LazyView<Props> = ComponentType<Props> & {
  /** Starts the download ahead of time (on hover, or when idle). Asks again if the last try failed. */
  preload: () => void;
};

const RETRY_MS = 700;

/**
 * Like next/dynamic, with two additions the desktop needs: `preload`, so an app can be
 * fetched before its window opens, and a second chance after a failed download (a tab
 * left open across a deploy, a dropped connection), which React.lazy alone never gives.
 * Render it under a <Suspense> for the loading state and an error boundary for failures.
 */
export function lazyView<Props extends object>(load: () => Promise<ComponentType<Props>>): LazyView<Props> {
  let Loaded: ComponentType<Props> | undefined;
  let pending: Promise<{ default: ComponentType<Props> }> | undefined;
  let failed = false;

  const start = () => (pending ??= load()
    // One quiet retry covers a blip in the connection.
    .catch(() => new Promise<void>((resolve) => setTimeout(resolve, RETRY_MS)).then(load))
    .then(
      (component) => ({ default: (Loaded = component) }),
      (error: unknown) => {
        failed = true;
        throw error;
      },
    ));
  // React.lazy remembers a failure for good, so a new one is made when the download is tried again.
  let Deferred = lazy(start);

  function View(props: Props) {
    // Code that has already arrived (preloaded) renders at once, with no loading state at all.
    // The choice is made once per mount: switching component later would reset the app's state.
    const [Component] = useState<ComponentType<Props>>(() => Loaded ?? Deferred);
    return <Component {...props} />;
  }
  View.preload = () => {
    if (failed) {
      failed = false;
      pending = undefined;
      Deferred = lazy(start);
    }
    start().catch(() => {});
  };
  return View;
}
