import "./globals.css";

const BOOT_SCRIPT = `try{var o=(location.search.match(/[?&]os=(\\w+)/)||[])[1];if(o?/^win/.test(o):JSON.parse(localStorage.getItem("portfolio-library:desktop")||"{}").os==="win98")document.documentElement.dataset.osBoot="win98"}catch(e){}`;

/** The desktop at "/". Its styles load here, so the pages under (site) never pay for them. */
export default function DesktopLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* Runs before the first paint: a visitor who left the site in Windows mode gets a blank
          teal lock screen (see globals.css) while the Windows code downloads, not a flash of Mac. */}
      <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
      {children}
    </>
  );
}
