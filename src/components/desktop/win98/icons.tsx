/**
 * Windows 98 style icons, drawn as 16x16 pixel grids. Each letter is a colour
 * from PALETTE and "." is transparent, so they are easy to redraw by hand.
 */

const PALETTE: Record<string, string> = {
  k: "#000000",
  w: "#ffffff",
  s: "#c0c0c0",
  g: "#808080",
  y: "#fff7b0",
  f: "#ffd75e",
  F: "#c9972a",
  b: "#000080",
  B: "#0000c0",
  c: "#7fd4f5",
  t: "#008080",
  d: "#1f9d3a",
  n: "#9a5b2c",
  l: "#0a55a8",
};

const E = "................";
const FOLDER_TOP = [E, E, "..kkkkk.........", ".kfffffk........", ".kfffffkkkkkkk..", ".kyyyyyyyyyyyk.."];
const FOLDER_ROW = ".kyfffffffffFk..";
const FOLDER_END = [".kyFFFFFFFFFFk..", ".kkkkkkkkkkkkk..", E, E];
const PAGE_TOP = [E, "...kkkkkkkk.....", "...kwwwwwwkk....", "...kwwwwwwkwk...", "...kwwwwwwkkkk..", "...kwwwwwwwwwk.."];
const PAGE_ROW = "...kwwwwwwwwwk..";
const PAGE_END = "...kkkkkkkkkkk..";

const ICONS = {
  computer: [
    E,
    ".kkkkkkkkkkkkk..",
    ".kwwwwwwwwwwgk..",
    ".kwkkkkkkkkkgk..",
    ".kwktttttttkgk..",
    ".kwktccttttkgk..",
    ".kwktttttttkgk..",
    ".kwktttttttkgk..",
    ".kwktttttttkgk..",
    ".kwkkkkkkkkkgk..",
    ".kwggggggggggk..",
    ".kkkkkkkkkkkkk..",
    "....kssssssk....",
    ".kkkkkkkkkkkkkk.",
    ".kwssssssssssgk.",
    ".kkkkkkkkkkkkkk.",
  ],
  folder: [...FOLDER_TOP, ...Array<string>(6).fill(FOLDER_ROW), ...FOLDER_END],
  programs: [
    ...FOLDER_TOP,
    FOLDER_ROW,
    ".kyffkkkkkkfFk..",
    ".kyffkbbbbkfFk..",
    ".kyffkwwwwkfFk..",
    ".kyffkwwwwkfFk..",
    ".kyffkkkkkkfFk..",
    ...FOLDER_END,
  ],
  notes: [
    E,
    "..kkkkkkkkkkkk..",
    "..kbbbbbbbbbbk..",
    "..kcbcbcbcbcbk..",
    "..kwwwwwwwwwwk..",
    "..kwggggggggwk..",
    "..kwwwwwwwwwwk..",
    "..kwggggggggwk..",
    "..kwwwwwwwwwwk..",
    "..kwgggggwwwwk..",
    "..kwwwwwwwwwwk..",
    "..kwggggggggwk..",
    "..kwwwwwwwwwwk..",
    "..kkkkkkkkkkkk..",
    E,
    E,
  ],
  mail: [
    E,
    E,
    E,
    ".kkkkkkkkkkkkkk.",
    ".kkwwwwwwwwwwkk.",
    ".kwkwwwwwwwwkwk.",
    ".kwwkwwwwwwkwwk.",
    ".kwwwkwwwwkwwwk.",
    ".kwwwwkkkkwwwwk.",
    ".kwwwwwwwwwwwwk.",
    ".kwwwwwwwwwwwwk.",
    ".kwwwwwwwwwwwwk.",
    ".kkkkkkkkkkkkkk.",
    E,
    E,
    E,
  ],
  preview: [
    ...PAGE_TOP,
    "...kwcccccccwk..",
    "...kwccyycccwk..",
    "...kwcccccdcwk..",
    "...kwcddcdddwk..",
    "...kwdddddddwk..",
    PAGE_ROW,
    "...kwggggggwwk..",
    PAGE_ROW,
    PAGE_END,
    E,
  ],
  document: [
    ...PAGE_TOP,
    "...kwgggggggwk..",
    PAGE_ROW,
    "...kwgggggggwk..",
    PAGE_ROW,
    "...kwAAAAAAAwk..",
    "...kwAAAAAAAwk..",
    PAGE_ROW,
    PAGE_END,
    E,
    E,
  ],
  photos: [
    E,
    ".kkkkkkkkkkkkkk.",
    ".knnnnnnnnnnnnk.",
    ".knccccccccccnk.",
    ".kncccccccyycnk.",
    ".kncccccccyycnk.",
    ".knccwwccccccnk.",
    ".kncccccddcccnk.",
    ".knccddddddccnk.",
    ".knddddddddddnk.",
    ".knddddddddddnk.",
    ".knnnnnnnnnnnnk.",
    ".kkkkkkkkkkkkkk.",
    E,
    E,
    E,
  ],
  terminal: [
    E,
    ".ssssssssssssss.",
    ".sbbbbbbbbbwwws.",
    ".skkkkkkkkkkkks.",
    ".skkkkkkkkkkkks.",
    ".skwkkkkkkkkkks.",
    ".skkwkkkkkkkkks.",
    ".skkkwkkwwwkkks.",
    ".skkwkkkkkkkkks.",
    ".skwkkkkkkkkkks.",
    ".skkkkkkkkkkkks.",
    ".skkkkkkkkkkkks.",
    ".ssssssssssssss.",
    ".gggggggggggggg.",
    E,
    E,
  ],
  linkedin: [
    E,
    ".llllllllllllll.",
    ".llllllllllllll.",
    ".llwwllllllllll.",
    ".llwwllllllllll.",
    ".llllllllllllll.",
    ".llwwlwwlwwwlll.",
    ".llwwlwwwwwwwll.",
    ".llwwlwwwllwwll.",
    ".llwwlwwlllwwll.",
    ".llwwlwwlllwwll.",
    ".llwwlwwlllwwll.",
    ".llllllllllllll.",
    ".llllllllllllll.",
    E,
    E,
  ],
  trash: [
    E,
    "......kkkk......",
    "...kkkkkkkkkk...",
    "...kssssssssk...",
    "...kkkkkkkkkk...",
    "....kwswswsk....",
    "....kwswswsk....",
    "....kwswswsk....",
    "....kwsdddsk....",
    "....kwsdddsk....",
    "....kwswswsk....",
    "....kwswswsk....",
    "....kwswswsk....",
    "....kkkkkkkk....",
    E,
    E,
  ],
  about: [
    E,
    ".kkkkkkkkkkkkkk.",
    ".kbbbbbbbbbbbbk.",
    ".kwwwwwwwwwwwwk.",
    ".kwwwwwBBwwwwwk.",
    ".kwwwwwBBwwwwwk.",
    ".kwwwwwwwwwwwwk.",
    ".kwwwwBBBwwwwwk.",
    ".kwwwwwBBwwwwwk.",
    ".kwwwwwBBwwwwwk.",
    ".kwwwwwBBwwwwwk.",
    ".kwwwwBBBBwwwwk.",
    ".kwwwwwwwwwwwwk.",
    ".kkkkkkkkkkkkkk.",
    E,
    E,
  ],
} satisfies Record<string, string[]>;

export type PixelIconName = keyof typeof ICONS;

/** `accent` colours any "A" pixels (the band on a document). */
export function PixelIcon({ name, accent = "#c00000" }: { name: PixelIconName; accent?: string }) {
  const rects: React.ReactNode[] = [];
  ICONS[name].forEach((row, y) => {
    for (let x = 0; x < 16; ) {
      const char = row[x] ?? ".";
      let end = x + 1;
      while (end < 16 && row[end] === char) end += 1;
      if (char !== ".") {
        rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={end - x} height={1.02} fill={char === "A" ? accent : PALETTE[char]} />);
      }
      x = end;
    }
  });
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" shapeRendering="crispEdges" className="block size-full">
      {rects}
    </svg>
  );
}
