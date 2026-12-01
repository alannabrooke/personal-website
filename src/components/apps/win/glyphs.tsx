import type { ReactNode } from "react";

/**
 * Toolbar pictures for the Windows programs, drawn on a 16x16 grid with whole-pixel
 * shapes (WinGlyph renders them with crisp edges). Add new ones freely.
 */

const K = "#000000";
const W = "#ffffff";
const GREY = "#808080";
const SILVER = "#c0c0c0";
const NAVY = "#000080";
const BLUE = "#1c5fd0";
const SKY = "#7fd4f5";
const GREEN = "#1f9d3a";
const YELLOW = "#ffd75e";
const PAPER = "#fff7b0";
const RED = "#d92626";
const TEAL = "#008080";

/** A filled shape with a 1px black outline. */
const shape = (points: string, fill: string) => <polygon points={points} fill={fill} stroke={K} strokeWidth="1" strokeLinejoin="miter" />;
const box = (x: number, y: number, w: number, h: number, fill: string, stroke = K) => <rect x={x + 0.5} y={y + 0.5} width={w - 1} height={h - 1} fill={fill} stroke={stroke} />;
const bar = (x: number, y: number, w: number, h: number, fill = K) => <rect x={x} y={y} width={w} height={h} fill={fill} />;
const page = <><polygon points="3.5,1.5 9.5,1.5 12.5,4.5 12.5,14.5 3.5,14.5" fill={W} stroke={K} /><polyline points="9.5,1.5 9.5,4.5 12.5,4.5" fill="none" stroke={K} /></>;
const folder = (fill = YELLOW) => <><polygon points="1.5,4.5 2.5,3.5 6.5,3.5 7.5,4.5 13.5,4.5 13.5,12.5 1.5,12.5" fill={fill} stroke={K} />{bar(2, 6, 11, 1, PAPER)}</>;
const lines = (x: number, y: number, w: number, count: number, fill = GREY) => <>{Array.from({ length: count }, (_, i) => <rect key={i} x={x} y={y + i * 2} width={w} height={1} fill={fill} />)}</>;

export const GLYPHS = {
  // Navigation
  back: shape("1.5,8 7.5,2.5 7.5,5.5 14.5,5.5 14.5,10.5 7.5,10.5 7.5,13.5", GREEN),
  forward: shape("14.5,8 8.5,2.5 8.5,5.5 1.5,5.5 1.5,10.5 8.5,10.5 8.5,13.5", GREEN),
  up: <>{folder()}{shape("8,5.5 11.5,9.5 9.5,9.5 9.5,11.5 6.5,11.5 6.5,9.5 4.5,9.5", GREEN)}</>,
  home: <>{shape("8,1.5 14.5,7.5 12.5,7.5 12.5,13.5 3.5,13.5 3.5,7.5 1.5,7.5", PAPER)}{bar(7, 9, 2, 4, "#9a5b2c")}{bar(11, 2, 2, 3, RED)}</>,
  refresh: <>{box(2, 1, 12, 14, W)}<path d="M5 8a3 3 0 1 1 3 3" fill="none" stroke={GREEN} strokeWidth="2" />{shape("3.5,7.5 6.5,7.5 5,10", GREEN)}</>,
  stop: <>{shape("5,1.5 11,1.5 14.5,5 14.5,11 11,14.5 5,14.5 1.5,11 1.5,5", RED)}<path d="M5.5 5.5l5 5M10.5 5.5l-5 5" stroke={W} strokeWidth="2" /></>,
  search: <><circle cx="6.5" cy="6.5" r="4" fill={SKY} stroke={K} /><path d="M9.5 9.5l5 5" stroke={K} strokeWidth="2.4" /></>,
  favorites: <>{folder()}{shape("8,5.5 9,7.5 11,7.5 9.5,9 10,11 8,10 6,11 6.5,9 5,7.5 7,7.5", RED)}</>,
  history: <><circle cx="8" cy="8" r="6" fill={W} stroke={K} /><path d="M8 4v4h3" fill="none" stroke={NAVY} strokeWidth="1.4" /></>,
  globe: <><circle cx="8" cy="8" r="6" fill={SKY} stroke={K} /><path d="M4 5c2 0 2 2 4 2s1 3-1 3-1 2-3 1zM10 3l3 2-1 3-2-1z" fill={GREEN} /></>,

  // Files
  new: page,
  open: <>{folder()}{shape("4.5,7.5 15.5,7.5 13.5,12.5 1.5,12.5", YELLOW)}</>,
  save: <>{box(2, 2, 12, 12, NAVY)}{bar(4, 3, 8, 5, W)}{bar(5, 10, 6, 4, SILVER)}{bar(9, 11, 1, 2, K)}</>,
  print: <>{bar(4, 2, 8, 4, W)}{box(4, 1, 8, 5, W)}{box(1, 6, 14, 6, SILVER)}{box(4, 10, 8, 5, W)}{bar(11, 8, 2, 1, GREEN)}</>,
  folder: folder(),
  document: <>{page}{lines(5, 6, 6, 4)}</>,
  image: <>{box(1, 2, 14, 12, SKY)}{shape("2,12.5 6,7.5 9,10.5 11,8.5 14,12.5", GREEN)}{bar(10, 4, 2, 2, YELLOW)}</>,
  properties: <>{page}{bar(5, 6, 2, 2, RED)}{bar(8, 6, 3, 1, GREY)}{bar(5, 10, 2, 2, BLUE)}{bar(8, 10, 3, 1, GREY)}</>,
  delete: <path d="M3 3l10 10M13 3L3 13" stroke={RED} strokeWidth="2.6" />,
  recycle: <>{shape("3.5,4.5 12.5,4.5 11.5,14.5 4.5,14.5", SILVER)}{bar(2, 3, 12, 1)}{bar(6, 1, 4, 2)}{bar(6, 6, 1, 7, GREY)}{bar(9, 6, 1, 7, GREY)}</>,

  // Editing
  cut: <><path d="M5 2l4 8M11 2L7 10" stroke={K} strokeWidth="1.2" fill="none" /><circle cx="5" cy="12" r="2" fill="none" stroke={NAVY} strokeWidth="1.4" /><circle cx="11" cy="12" r="2" fill="none" stroke={NAVY} strokeWidth="1.4" /></>,
  copy: <>{box(2, 1, 8, 10, W)}{box(6, 5, 8, 10, W)}{lines(8, 8, 4, 3, NAVY)}</>,
  paste: <>{box(2, 2, 11, 13, "#9a5b2c")}{bar(5, 1, 5, 3, SILVER)}{box(6, 6, 8, 9, W)}{lines(8, 8, 4, 3, NAVY)}</>,
  undo: <path d="M3 7h6a3.5 3.5 0 0 1 0 7H7M3 7l3-3M3 7l3 3" fill="none" stroke={NAVY} strokeWidth="1.6" />,
  redo: <path d="M13 7H7a3.5 3.5 0 0 0 0 7h2M13 7l-3-3M13 7l-3 3" fill="none" stroke={NAVY} strokeWidth="1.6" />,
  find: <>{page}<circle cx="8" cy="8" r="2.5" fill={SKY} stroke={K} /><path d="M10 10l3 3" stroke={K} strokeWidth="1.6" /></>,
  bold: <path d="M4 2h5a3 3 0 0 1 1.6 5.6A3.2 3.2 0 0 1 9.5 14H4zM7 4.5v2.5h1.5a1.25 1.25 0 0 0 0-2.5zM7 9.5v2.5h2a1.25 1.25 0 0 0 0-2.5z" fill={K} fillRule="evenodd" />,
  italic: <path d="M7 2h6v2h-2l-3 8h2v2H4v-2h2l3-8H7z" fill={K} />,
  underline: <><path d="M4 2v6a4 4 0 0 0 8 0V2h-2v6a2 2 0 0 1-4 0V2z" fill={K} />{bar(3, 13, 10, 1)}</>,
  alignLeft: <>{bar(2, 3, 12, 1)}{bar(2, 6, 8, 1)}{bar(2, 9, 12, 1)}{bar(2, 12, 6, 1)}</>,
  alignCenter: <>{bar(2, 3, 12, 1)}{bar(4, 6, 8, 1)}{bar(2, 9, 12, 1)}{bar(5, 12, 6, 1)}</>,
  alignRight: <>{bar(2, 3, 12, 1)}{bar(6, 6, 8, 1)}{bar(2, 9, 12, 1)}{bar(8, 12, 6, 1)}</>,
  bullets: <>{bar(2, 3, 2, 2)}{bar(6, 3, 8, 1)}{bar(2, 7, 2, 2)}{bar(6, 7, 8, 1)}{bar(2, 11, 2, 2)}{bar(6, 11, 8, 1)}</>,
  color: <>{bar(2, 12, 12, 3, RED)}<path d="M5 10l3-8 3 8M6 7.5h4" fill="none" stroke={K} strokeWidth="1.5" /></>,

  // Views
  largeIcons: <>{box(2, 2, 5, 5, YELLOW)}{box(9, 2, 5, 5, YELLOW)}{box(2, 9, 5, 5, YELLOW)}{box(9, 9, 5, 5, YELLOW)}</>,
  list: <>{bar(2, 3, 3, 2, YELLOW)}{bar(6, 3, 8, 1)}{bar(2, 7, 3, 2, YELLOW)}{bar(6, 7, 8, 1)}{bar(2, 11, 3, 2, YELLOW)}{bar(6, 11, 8, 1)}</>,
  details: <>{box(1, 2, 14, 12, W)}{bar(2, 3, 12, 2, SILVER)}{bar(6, 3, 1, 10, GREY)}{lines(2, 7, 3, 3, NAVY)}{lines(8, 7, 5, 3)}</>,
  thumbnails: <>{box(1, 2, 6, 6, SKY)}{box(9, 2, 6, 6, SKY)}{bar(2, 10, 4, 1)}{bar(10, 10, 4, 1)}{bar(2, 12, 4, 1, GREY)}{bar(10, 12, 4, 1, GREY)}</>,
  zoomIn: <><circle cx="6.5" cy="6.5" r="4.5" fill={W} stroke={K} /><path d="M9.8 9.8l4.5 4.5" stroke={K} strokeWidth="2.2" />{bar(4, 6, 5, 1, NAVY)}{bar(6, 4, 1, 5, NAVY)}</>,
  zoomOut: <><circle cx="6.5" cy="6.5" r="4.5" fill={W} stroke={K} /><path d="M9.8 9.8l4.5 4.5" stroke={K} strokeWidth="2.2" />{bar(4, 6, 5, 1, NAVY)}</>,
  fit: <>{box(2, 2, 12, 12, W)}{shape("4,8 6.5,5.5 6.5,10.5", NAVY)}{shape("12,8 9.5,5.5 9.5,10.5", NAVY)}</>,
  panes: <>{box(1, 2, 14, 12, W)}{bar(2, 3, 4, 10, SILVER)}{bar(6, 3, 1, 10, K)}</>,

  // Mail and people
  mail: <>{box(1, 3, 14, 10, W)}<path d="M1.5 3.5l6.5 5 6.5-5" fill="none" stroke={K} /></>,
  send: <>{box(1, 5, 11, 8, W)}<path d="M1.5 5.5l5.5 4 5.5-4" fill="none" stroke={K} />{shape("10,1.5 15,4 10,6.5", GREEN)}</>,
  reply: <>{box(4, 5, 11, 8, W)}<path d="M4.5 5.5l5.5 4 5.5-4" fill="none" stroke={K} />{shape("1,4 6,1.5 6,6.5", RED)}</>,
  attach: <path d="M11 4v7a3 3 0 0 1-6 0V4.5a2 2 0 0 1 4 0V11a1 1 0 0 1-2 0V5" fill="none" stroke={K} strokeWidth="1.2" />,
  addressBook: <>{box(3, 1, 11, 14, "#9a5b2c")}{bar(5, 3, 7, 4, W)}{bar(2, 4, 2, 1)}{bar(2, 8, 2, 1)}{bar(2, 12, 2, 1)}</>,
  person: <><circle cx="8" cy="5" r="3" fill="#f2c9a0" stroke={K} />{shape("2.5,14.5 4,9.5 12,9.5 13.5,14.5", BLUE)}</>,
  people: <><circle cx="5.5" cy="5" r="2.5" fill="#f2c9a0" stroke={K} /><circle cx="11" cy="6" r="2.5" fill="#f2c9a0" stroke={K} />{shape("1.5,13.5 2.5,9 8.5,9 9.5,13.5", GREEN)}{shape("7.5,14.5 8.5,10 13.5,10 14.5,14.5", BLUE)}</>,
  phone: <path d="M3 2h3l1 4-2 1c1 2 2 3 4 4l1-2 4 1v3c-6 1-12-5-11-11z" fill={GREY} stroke={K} />,
  camera: <>{box(1, 4, 10, 8, GREY)}{shape("11,7 15,4.5 15,11.5 11,9", GREY)}{bar(3, 6, 2, 2, RED)}</>,

  // Media
  play: shape("4.5,2.5 13.5,8 4.5,13.5", K),
  pause: <>{bar(4, 3, 3, 10)}{bar(9, 3, 3, 10)}</>,
  stopSquare: bar(4, 4, 8, 8),
  record: <circle cx="8" cy="8" r="4.5" fill={RED} stroke="#7a0000" />,
  previous: <>{bar(3, 3, 2, 10)}{shape("13,3 6,8 13,13", K)}</>,
  next: <>{bar(11, 3, 2, 10)}{shape("3,3 10,8 3,13", K)}</>,
  rewind: <>{shape("8,3 2,8 8,13", K)}{shape("14,3 8,8 14,13", K)}</>,
  fastForward: <>{shape("2,3 8,8 2,13", K)}{shape("8,3 14,8 8,13", K)}</>,
  eject: <>{shape("8,2.5 13.5,9.5 2.5,9.5", K)}{bar(3, 11, 10, 2)}</>,
  volume: <>{shape("2,6 5,6 9,2.5 9,13.5 5,10 2,10", GREY)}<path d="M11 5.5q2 2.500 0 5M12.800 3.500q3.500 4.500 0 9" fill="none" stroke={K} /></>,
  mic: <><rect x="6" y="1.500" width="4" height="8" rx="2" fill={GREY} stroke={K} /><path d="M3.500 7.500a4.500 4.500 0 0 0 9 0M8 12v2.500M5 14.500h6" fill="none" stroke={K} /></>,
  note: <><path d="M6 3v8.500M6 3l7-1.500v8.500" fill="none" stroke={K} strokeWidth="1.400" /><ellipse cx="4.500" cy="12" rx="2.200" ry="1.700" fill={K} /><ellipse cx="11.500" cy="10.500" rx="2.200" ry="1.700" fill={K} /></>,

  // Things
  calendar: <>{box(1, 2, 14, 13, W)}{bar(2, 3, 12, 3, NAVY)}{bar(4, 1, 1, 3)}{bar(11, 1, 1, 3)}{lines(3, 8, 10, 3, GREY)}{bar(6, 7, 1, 7, GREY)}{bar(9, 7, 1, 7, GREY)}</>,
  clock: <><circle cx="8" cy="8" r="6.500" fill={W} stroke={K} /><path d="M8 4v4l3 2" fill="none" stroke={K} strokeWidth="1.300" /></>,
  check: <path d="M2.500 8.500l3.500 3.500 7.500-8" fill="none" stroke={GREEN} strokeWidth="2.400" />,
  plus: <>{bar(7, 3, 2, 10, GREEN)}{bar(3, 7, 10, 2, GREEN)}</>,
  minus: bar(3, 7, 10, 2, RED),
  help: <><circle cx="8" cy="8" r="6.500" fill={YELLOW} stroke={K} /><path d="M6 6.500a2 2 0 1 1 3 1.700c-.700.500-1 .800-1 1.800" fill="none" stroke={K} strokeWidth="1.500" />{bar(7, 11, 2, 2)}</>,
  info: <><circle cx="8" cy="8" r="6.500" fill={W} stroke={NAVY} />{bar(7, 4, 2, 2, NAVY)}{bar(7, 7, 2, 5, NAVY)}</>,
  warning: <>{shape("8,1.500 15,14 1,14", YELLOW)}{bar(7, 6, 2, 4)}{bar(7, 11, 2, 2)}</>,
  star: shape("8,1.500 10,6 14.500,6.300 11,9.300 12.200,14 8,11.500 3.800,14 5,9.300 1.500,6.300 6,6", YELLOW),
  heart: <path d="M8 14L2.500 8.500a3.300 3.300 0 0 1 5.500-3.800 3.300 3.300 0 0 1 5.500 3.800z" fill={RED} stroke={K} />,
  pin: <><path d="M8 14.500C5 10.500 3.500 8.500 3.500 6a4.500 4.500 0 0 1 9 0c0 2.500-1.500 4.500-4.500 8.500z" fill={RED} stroke={K} /><circle cx="8" cy="6" r="1.500" fill={W} /></>,
  computer: <>{box(2, 2, 12, 9, SILVER)}{bar(4, 4, 8, 5, TEAL)}{bar(6, 11, 4, 2, GREY)}{box(3, 13, 10, 2, SILVER)}</>,
  disk: <>{box(1, 5, 14, 7, SILVER)}{bar(3, 9, 6, 1, GREY)}{bar(11, 8, 2, 2, GREEN)}</>,
  chart: <>{box(1, 2, 14, 12, W)}<polyline points="3,11 6,7 8,9 12,4" fill="none" stroke={GREEN} strokeWidth="1.400" /></>,
  pencil: <>{shape("11,1.500 14.500,5 6,13.500 2,14 2.500,10", YELLOW)}{bar(2, 13, 2, 1)}</>,
  brush: <>{shape("9.500,1.500 14.500,6.500 9,10 6,7", "#9a5b2c")}{shape("6,7 9,10 5,14.500 1.500,14.500 3,11", BLUE)}</>,
  eraser: shape("6,3.500 13.500,3.500 10,12.500 2.500,12.500", "#f2a0b0"),
  fill: <>{shape("3,8 8,3 13,8 8,13", SILVER)}<path d="M13.500 9c1 1.500 1.500 2.500 1.500 3.500a1.500 1.500 0 0 1-3 0c0-1 .500-2 1.500-3.500z" fill={BLUE} /></>,
  font: <path d="M2 13.500L6.500 2h3L14 13.500h-2.600l-1-2.800H5.600l-1 2.800zM6.400 8.500h3.200L8 4z" fill={K} fillRule="evenodd" />,
  settings: <><circle cx="8" cy="8" r="5" fill={SILVER} stroke={K} /><circle cx="8" cy="8" r="2" fill={W} stroke={K} />{bar(7, 1, 2, 2)}{bar(7, 13, 2, 2)}{bar(1, 7, 2, 2)}{bar(13, 7, 2, 2)}</>,
  close: <path d="M2 2l12 12M14 2L2 14" stroke={K} strokeWidth="3" />,
  chevronDown: shape("3,6 13,6 8,11", K),
  chevronRight: shape("6,3 11,8 6,13", K),
} satisfies Record<string, ReactNode>;

export type GlyphName = keyof typeof GLYPHS;
