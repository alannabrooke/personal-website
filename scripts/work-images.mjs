#!/usr/bin/env node
/**
 * Turns project pictures into the sized files the pages load from public/work.
 * Run it with: node scripts/work-images.mjs <folder of pictures>
 *
 * It expects files named <project id>-cover.png (tall, 4:5) and <project id>-wide.png (16:9);
 * .jpg and .webp work too. Each becomes two AVIF and two WebP files, for example
 * casa-irere-cover-560.avif and casa-irere-cover-1120.avif. The widths match
 * src/components/site/WorkImage.tsx, so change them in both places.
 *
 * It uses sharp, which is installed with Next.js. Nothing here runs during a build.
 */
import { mkdirSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const KINDS = {
  cover: { widths: [560, 1120], ratio: 5 / 4 },
  wide: { widths: [960, 1600], ratio: 9 / 16 },
};

const source = process.argv[2];
if (!source) {
  console.error("Usage: node scripts/work-images.mjs <folder of pictures>");
  process.exit(1);
}
const target = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "work");
mkdirSync(target, { recursive: true });

let made = 0;
for (const file of readdirSync(source).sort()) {
  const match = /^(.+)-(cover|wide)\.(png|jpe?g|webp)$/i.exec(file);
  if (!match) continue;
  const [, id, kind] = match;
  const { widths, ratio } = KINDS[kind];
  for (const width of widths) {
    const resized = sharp(join(source, file)).resize(width, Math.round(width * ratio), { fit: "cover", position: "attention" });
    await resized.clone().avif({ quality: 52, effort: 6 }).toFile(join(target, `${id}-${kind}-${width}.avif`));
    await resized.clone().webp({ quality: 76, effort: 6 }).toFile(join(target, `${id}-${kind}-${width}.webp`));
    made += 2;
  }
  console.log(`${id}: ${kind}`);
}
console.log(made ? `Wrote ${made} files to public/work.` : "No files named <id>-cover.* or <id>-wide.* in that folder.");
