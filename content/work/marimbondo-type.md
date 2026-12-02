---
title: A type shop where you test before you read
summary: Marimbondo Type is a two-person foundry that draws loud display typefaces. I designed and built a shop where the first thing you do with a font is type with it.
services: [Web design, E-commerce, Development]
timeline: 8 weeks, 2024
stats: ["9 | typefaces in the catalogue", "2.4x | longer type tester sessions", "28 kB | JavaScript on a specimen page", "0 | cookie banners"]
cover: A giant glossy yellow letter a on a white studio floor, with a small black wasp resting on top
wide: A printer's tray of metal and wood type blocks, a few of them inked yellow
---

## The brief

Marimbondo is the Portuguese word for a wasp, and the foundry lives up to it: two people, nine typefaces, all of them with a sting. Their work was being sold through a generic shop template that showed every font as a small grey image next to a price.

That is a strange way to sell letters. Nobody buys a typeface from a thumbnail. They buy it after setting their own headline in it and feeling slightly smug.

The brief was simple. Build a shop where the fonts are the interface.

## The approach

The whole site is a type tester with a checkout attached.

The home page is one enormous editable line of text. You land on it with the cursor already blinking. Type anything, and it sets in the newest release. Scroll, and the same words follow you down the page in every other family in the catalogue.

Each typeface then has a specimen page with three parts:

- **A tester** with sliders for size, weight and width, driven by the variable font itself.
- **A character set** you can explore with the arrow keys, glyph by glyph.
- **A plain licence table**, with prices that update as you choose.

There is very little else. No lifestyle photography, no mockups of imaginary coffee brands.

> If the product is letters, the page should be made of letters. Everything else is packaging.

## Details that mattered

**Fonts are heavy, so everything else is light.** A specimen page loads one variable font file and about 28 kB of JavaScript. Other families load only when they scroll into view, each with a metric-matched fallback so the page does not jump when the real font arrives.

**The tester is real text.** It is an ordinary editable element, not a canvas. It works with a keyboard, a screen reader, a spell checker and your own language's input method. People paste entire paragraphs into it, which is exactly the point.

**Sizing is fluid.** Display type that looks right at one width looks wrong at most others, so the tester scales with the viewport. I worked the scale out with the same method as my [Type Scale tool](/lab/type-scale), and wrote up the reasoning in [a short essay](/writing/fluid-type-without-the-maths).

**Licensing is a sentence.** Font licences are famously hard to read. The table here asks two questions (where will you use it, and how many people) and answers in plain language. The full legal text is one click away for the people who enjoy that sort of thing.

**Checkout is three fields.** Email, card, done. The files arrive by email and stay available from a private link. There are no accounts, because nobody wants a password for a font shop.

There is also one thing nobody asked for. Type the foundry's name into any tester and the letters buzz, very slightly, for a second. The founders found it on their own, two days after launch.

## The result

Compared with the old template, visitors now spend 2.4 times longer in the tester, and a larger share of them reach the licence table. The foundry's two newest releases were its best launches so far.

The site sets no tracking cookies, so it shows no cookie banner. Sales figures come from the payment provider and a simple, private page counter. It turns out you can run a shop without following people around the internet.

## What I would do again

Start from the one action that matters and make it impossible to miss. Here it was typing. On most sites it is something just as small, hiding under a carousel.
