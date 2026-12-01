/** A small four-pane flag, used for the Start button and the Mac menu bar toggle. */
export function WindowsFlag({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={className} shapeRendering="crispEdges">
      <path fill="#f25022" d="M1 2.6 7 1.7V7.5H1z" />
      <path fill="#7fba00" d="M8 1.55 15 .5v7H8z" />
      <path fill="#00a4ef" d="M1 8.5h6v5.8l-6-.9z" />
      <path fill="#ffb900" d="M8 8.5h7v7l-7-1.05z" />
    </svg>
  );
}
