import { profile, projects } from "@/data/content";
import { labTools } from "@/lab/registry";
import { getPosts } from "@/lib/content";

type Entry = { href: string; label: string; pages?: Entry[] };

/** The plain pages, in the order of the site's own navigation. */
function sections(): Entry[] {
  return [
    { href: "/home", label: "Home" },
    { href: "/about", label: "About" },
    { href: "/work", label: "Work", pages: projects.map((project) => ({ href: `/work/${project.id}`, label: project.name })) },
    { href: "/writing", label: "Writing", pages: getPosts().map((post) => ({ href: `/writing/${post.slug}`, label: post.title })) },
    { href: "/lab", label: "Lab", pages: labTools.map((tool) => ({ href: `/lab/${tool.slug}`, label: tool.title })) },
    { href: "/resume", label: "Résumé" },
  ];
}

/**
 * What the desktop at "/" says to anyone who cannot see or run it: search engines, screen readers
 * and browsers without JavaScript. The desktop itself is all client code inside an inert <main>,
 * so this is the only real text and the only real links in the HTML of the home page.
 */
export function SiteIndex() {
  const all = sections();
  return (
    <>
      {/* First in the tab order, off screen until it has focus. The lock screen sits at z-index 10000. */}
      <a
        href="/home"
        className="fixed left-3 top-3 z-[10001] -translate-y-[200%] rounded-lg bg-[#f3f1ec] px-4 py-2.5 text-sm font-medium text-[#0e0f10] shadow-lg outline-2 outline-offset-2 outline-[#0e0f10] transition-transform focus:translate-y-0 motion-reduce:transition-none"
      >
        Skip to the plain site
      </a>

      {/* Hidden by clipping, so it is still read aloud and still crawled. The links are out of the
          tab order (a sighted keyboard user would tab through twenty links they cannot see) but a
          screen reader lists and follows them as usual. */}
      <header className="sr-only">
        <h1>
          {profile.name}, {profile.title}
        </h1>
        <p>{profile.tagline}</p>
        <p>{profile.bio[0]}</p>
        <p>This page is an interactive desktop. Everything on it is also on plain pages:</p>
        <nav aria-label="Site">
          <ul>
            {all.map(({ href, label, pages }) => (
              <li key={href}>
                <a href={href} tabIndex={-1}>
                  {label}
                </a>
                {pages && pages.length > 0 && (
                  <ul>
                    {pages.map((page) => (
                      <li key={page.href}>
                        <a href={page.href} tabIndex={-1}>
                          {page.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </nav>
      </header>

      {/* Without JavaScript the desktop never leaves its lock screen, so this covers it. */}
      <noscript>
        <div className="fixed inset-0 z-[2147483647] overflow-auto bg-[#f3f1ec] p-8 text-lg leading-relaxed text-[#0e0f10] sm:p-16">
          <p className="text-4xl font-semibold tracking-tight">{profile.name}</p>
          <p className="mt-3 max-w-xl">{profile.tagline}</p>
          <p className="mt-8 max-w-xl">The desktop on this page needs JavaScript. The same content is on plain pages:</p>
          <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
            {all.map(({ href, label }) => (
              <li key={href}>
                <a className="font-medium text-[#b0362f] underline underline-offset-4" href={href}>
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </noscript>
    </>
  );
}
