import { Cover } from "./Cover";

/** Widths of the files in public/work, made by scripts/work-images.mjs. */
const WIDTHS = { cover: [560, 1120], wide: [960, 1600] } as const;
const RATIO = { cover: 5 / 4, wide: 9 / 16 } as const;

type Props = {
  id: string;
  kind: keyof typeof WIDTHS;
  /** What the picture shows. Leave it out and the project gets a generative cover drawn from its colour. */
  alt?: string;
  color: string;
  /** How wide the picture is on screen, as the sizes attribute of an <img>. */
  sizes: string;
  /** For the one picture a page opens with. */
  eager?: boolean;
};

/**
 * A project's picture from public/work/<id>-<kind>-<width>.avif and .webp.
 * The files are already the right sizes, so no image optimizer is involved.
 */
export function WorkImage({ id, kind, alt, color, sizes, eager = false }: Props) {
  if (alt === undefined) return <Cover seed={id} color={color} />;
  const [small, large] = WIDTHS[kind];
  const set = (type: string) => `/work/${id}-${kind}-${small}.${type} ${small}w, /work/${id}-${kind}-${large}.${type} ${large}w`;
  return (
    <picture>
      <source type="image/avif" srcSet={set("avif")} sizes={sizes} />
      <source type="image/webp" srcSet={set("webp")} sizes={sizes} />
      <img
        src={`/work/${id}-${kind}-${small}.webp`}
        alt={alt}
        width={small}
        height={Math.round(small * RATIO[kind])}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : undefined}
        decoding="async"
      />
    </picture>
  );
}
