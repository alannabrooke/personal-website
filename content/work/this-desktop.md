---
title: A portfolio you can open, drag and poke
summary: This website is a small operating system. I built it to show how I work, not just what I have made, and to prove that playful and fast are not opposites.
services: [Concept, Interaction design, Development]
timeline: Ongoing, 2026
stats: ["30 | small apps", "7 | Lab tools", "4 | runtime dependencies", "2 | operating systems"]
cover: A stack of frosted glass panes lit electric blue, floating like overlapping windows on black
wide: Rows of blank glass app tiles glowing in different colours on a dark glossy surface
---

## The brief

Every few years I redesign my portfolio, and every time I end up with the same thing: a grid of thumbnails and a paragraph about being passionate. It is accurate. It is also what everyone else has.

This time I wrote myself a stricter brief.

- Show how I think, not just the finished work.
- Make it fun to explore for five minutes, and useful in thirty seconds.
- Keep it fast, accessible and easy to find in a search engine. No excuses because it is "an experiment".

The answer was a desktop. A menu bar, a dock, windows you can drag about, and about thirty small apps that each do one thing.

## The approach

A desktop is a good shape for a portfolio because everybody already knows how it works. Projects live in Finder. My résumé opens in Preview. Mail is how you reach me. There is a Terminal for people who would rather type.

Nothing needs explaining, so the interface can get out of the way and let people poke around. I wrote more about that decision in [Why my portfolio is a desktop](/writing/why-my-portfolio-is-a-desktop).

But a desktop alone would have failed the second half of the brief. A recruiter with ninety seconds does not want to drag a window. A search engine does not want to either. So the site has two layers that share one set of content.

1. **The desktop**, for exploring.
2. **Plain pages** for [work](/work), [writing](/writing), [about](/about) and the [résumé](/resume), for reading, linking and indexing.

Every project you can open in Finder is also a normal page with a normal address. This case study is one of them.

> The playful version and the practical version should be the same site, not two sites that disagree.

## Details that mattered

**It is mostly not there until you ask.** The first load is the desktop, the dock and one open note. Each app is its own small bundle and arrives when you open it. Thirty apps cost the first visit almost nothing.

**It runs on four dependencies.** A framework, React in its two packages, and an icon set. The windows, menus, sliders and every tool in the Lab are written by hand, with plain Canvas and WebGL where pixels are involved. That is not purism. It is the cheapest way to keep the site small.

**The Lab is real.** The [Lab](/lab) holds seven small tools I actually use: a [fluid type scale](/lab/type-scale), a [contrast checker](/lab/contrast), an [easing editor](/lab/easing), a [mesh gradient](/lab/gradient) maker and a few stranger things. Each one works as a window on the desktop and as a page of its own.

**Keyboard and motion are part of the design.** The aim is that everything can be reached without a mouse, and that everything that animates has a quieter version for people who have asked their system for less motion.

**There are secrets.** There is a second operating system in here, from 1998. There is a Time Machine in the menu bar: turn it on, hover over my portrait, and a much younger version of me looks back. There are more. I am not going to list them.

## The result

It is too early for numbers, and I do not think numbers are the point of a portfolio. The result I wanted is a site that feels like me: a little obsessive about details, quick, and not entirely serious.

The practical result is a codebase I enjoy opening. All of the words live in a folder of plain files, so updating a project is an edit to a text file, not a redesign.

## What is next

More Lab tools, as I need them. A few more hidden things. And at some point, inevitably, a screensaver.
