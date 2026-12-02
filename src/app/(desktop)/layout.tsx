import "./globals.css";

const BOOT_SCRIPT = `try{var o=(location.search.match(/[?&]os=(\\w+)/)||[])[1];if(o?/^win/.test(o):JSON.parse(localStorage.getItem("portfolio-library:desktop")||"{}").os==="win98")document.documentElement.dataset.osBoot="win98"}catch(e){}`;

// The lock screen is on screen before its code has loaded, and a click or key press in that gap would go
// nowhere. This notes that the visitor asked to come in; Desktop.tsx lets them in the moment it starts.
const EARLY_OPEN_SCRIPT = `try{var w=window.__lockEarly=function(e){if(e.type=="keydown"?(e.key=="Enter"||e.key.length==1)&&!e.metaKey&&!e.ctrlKey&&!e.altKey:e.target.closest&&e.target.closest(".lock-screen"))document.documentElement.dataset.earlyOpen=""};addEventListener("click",w,true);addEventListener("keydown",w,true)}catch(e){}`;

// Fills the lock screen clock (see LockScreen.tsx) before the first paint, in the same formats React uses after it loads.
const CLOCK_SCRIPT = `try{var d=new Date,q=function(s){return document.querySelector(s)};q("[data-lock-date]").textContent=d.toLocaleDateString(void 0,{weekday:"long",month:"long",day:"numeric"});q("[data-lock-time]").textContent=d.toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"}).replace(/\\s?[AP]M$/i,"")}catch(e){}`;

/** The desktop at "/". Its styles load here, so the pages under (site) never pay for them. */
export default function DesktopLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* Runs before the first paint: a visitor who left the site in Windows mode gets a blank
          teal lock screen (see globals.css) while the Windows code downloads, not a flash of Mac. */}
      <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
      <script dangerouslySetInnerHTML={{ __html: EARLY_OPEN_SCRIPT }} />
      {children}
      <script dangerouslySetInnerHTML={{ __html: CLOCK_SCRIPT }} />
    </>
  );
}
