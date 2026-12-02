import { use, type ComponentType } from "react";

/** A component whose code is downloaded the first time it renders, or earlier through `preload`. */
export type LazyView<Props> = ComponentType<Props> & {
  /** Starts the download ahead of time (on hover, or when idle). Asks again if the last try failed. */
  preload: () => void;
};

const RETRY_MS = 700;

/**
 * Like next/dynamic, with two additions the desktop needs: `preload`, so an app can be
 * fetched before its window opens, and a second chance after a failed download (a tab
 * left open across a deploy, a dropped connection), which React.lazy never gives.
 * Render it under a <Suspense> for the loading state and an error boundary for failures.
 */
export function lazyView<Props extends object>(load: () => Promise<ComponentType<Props>>): LazyView<Props> {
  let Loaded: ComponentType<Props> | undefined;
  let pending: Promise<ComponentType<Props>> | undefined;
  let failed = false;

  const start = () => (pending ??= load()
    // One quiet retry covers a blip in the connection.
    .catch(() => new Promise<void>((resolve) => setTimeout(resolve, RETRY_MS)).then(load))
    .then(
      (component) => (Loaded = component),
      (error: unknown) => {
        // The rejected promise is kept, so every render throws the same error until someone asks again.
        failed = true;
        throw error;
      },
    ));

  function Lazy(props: Props) {
    const Component = Loaded ?? use(start());
    return <Component {...props} />;
  }
  Lazy.preload = () => {
    if (failed) {
      failed = false;
      pending = undefined;
    }
    start().catch(() => {});
  };
  return Lazy;
}
