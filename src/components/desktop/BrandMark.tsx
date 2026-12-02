/** The outline of the A, in the 32 by 32 space of src/app/icon.svg. */
export const BRAND_A = "M9.4 7h5.2L20 25h-4.1l-1.1-3.8H9.2L8.1 25H4zm2.6 4.4-1.9 6.4h3.8z";

/** The site's own mark, the same drawing as src/app/icon.svg: a capital A and a red full stop. The A takes the text colour. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="3 5 26 22" className={className}>
      <path fill="currentColor" fillRule="evenodd" d={BRAND_A} />
      <circle fill="#ff5a4f" cx="24.5" cy="22" r="3" />
    </svg>
  );
}
