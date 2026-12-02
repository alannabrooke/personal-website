"use client";

import { useEffect, useRef } from "react";

/**
 * All of the site's scripted motion, in one small component mounted once by the layout:
 *
 * 1. Reveals. An element with class "reveal" that starts below the fold rises in as it scrolls
 *    into view. Anything already on screen is left alone, so nothing blinks.
 * 2. The pointer. A label follows the mouse over anything with data-cursor (and data-cursor-note),
 *    and such an element gets --mx and --my (-0.5 to 0.5) so CSS can shift what is inside it.
 * 3. The header steps aside while scrolling down and comes back on the way up.
 *
 * Without JavaScript, or with reduced motion, the page is simply still: see "Motion" in site.css.
 */
export function SiteMotion() {
  const labelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const site = document.querySelector<HTMLElement>(".site");
    const label = labelRef.current;
    if (!site || !label) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const [title, note] = label.children as unknown as [HTMLElement, HTMLElement];
    const stop = new AbortController();
    const on = { signal: stop.signal, passive: true } as const;

    // 1. Reveals. Played with the Web Animations API, so the elements themselves are never
    // changed: React may still be hydrating them when this runs.
    let io: IntersectionObserver | undefined;
    let watcher: MutationObserver | undefined;
    if (!still) {
      const known = new WeakSet<Element>();
      io = new IntersectionObserver(
        (entries) => {
          for (const { target, isIntersecting } of entries) {
            if (!isIntersecting) continue;
            io?.unobserve(target);
            // --i staggers the elements of one row.
            const order = Number(getComputedStyle(target).getPropertyValue("--i")) || 0;
            target.animate(
              [
                { opacity: 0, translate: "0 3.5rem", scale: 0.96 },
                { opacity: 1, translate: "0 0", scale: 1 },
              ],
              { duration: 950, delay: order * 80, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: "backwards" },
            );
          }
        },
        // A little before the element shows, so it is never seen standing still first.
        { rootMargin: "0px 0px 3% 0px" },
      );
      const scan = () => {
        for (const element of site.querySelectorAll(".reveal")) {
          if (known.has(element)) continue;
          known.add(element);
          if (element.getBoundingClientRect().top > innerHeight) io?.observe(element);
        }
      };
      scan();
      // A new page arrives as new elements under <main>.
      watcher = new MutationObserver(scan);
      watcher.observe(site.querySelector("main") ?? site, { childList: true, subtree: true });
    }

    // 2. The pointer
    let target: HTMLElement | null = null;
    let x = 0;
    let y = 0;
    let toX = 0;
    let toY = 0;
    let frame = 0;
    const follow = () => {
      x += (toX - x) * (still ? 1 : 0.22);
      y += (toY - y) * (still ? 1 : 0.22);
      label.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
      frame = target && Math.abs(toX - x) + Math.abs(toY - y) > 0.3 ? requestAnimationFrame(follow) : 0;
    };
    const release = () => {
      if (!target) return;
      target = null;
      delete label.dataset.on;
    };
    site.addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerType !== "mouse") return;
        // From here on CSS knows there is a mouse, and hides the captions the label replaces.
        site.dataset.pointer = "";
        const next = (event.target as Element).closest<HTMLElement>("[data-cursor]");
        if (!next) return release();
        const rect = next.getBoundingClientRect();
        next.style.setProperty("--mx", ((event.clientX - rect.left) / rect.width - 0.5).toFixed(3));
        next.style.setProperty("--my", ((event.clientY - rect.top) / rect.height - 0.5).toFixed(3));
        const entering = next !== target;
        if (entering) {
          title.textContent = next.dataset.cursor ?? "";
          note.textContent = next.dataset.cursorNote ?? "";
        }
        // Beside the pointer, and flipped to its left near the right edge of the window.
        const width = label.offsetWidth;
        toX = event.clientX + 16 + width > innerWidth ? event.clientX - 12 - width : event.clientX + 16;
        toY = event.clientY + 18;
        if (entering && !target) [x, y] = [toX, toY];
        target = next;
        label.dataset.on = "";
        if (!frame) frame = requestAnimationFrame(follow);
      },
      on,
    );
    site.addEventListener("pointerleave", release, on);
    site.addEventListener("pointerdown", release, on);

    // 3. The header
    const header = site.querySelector<HTMLElement>(".masthead");
    let last = scrollY;
    let queued = false;
    addEventListener(
      "scroll",
      () => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => {
          queued = false;
          const now = scrollY;
          // The pointer has not moved but what is under it has.
          release();
          if (Math.abs(now - last) < 8) return;
          header?.toggleAttribute("data-away", now > last && now > 200);
          last = now;
        });
      },
      on,
    );

    return () => {
      stop.abort();
      io?.disconnect();
      watcher?.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={labelRef} className="cursor-label" aria-hidden="true">
      <span className="cursor-title" />
      <span className="cursor-note" />
    </div>
  );
}
