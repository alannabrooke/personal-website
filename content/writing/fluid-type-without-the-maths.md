---
title: Fluid type, without the maths headache
date: 2026-06-09
summary: Text that scales smoothly between a phone and a wide screen takes one line of CSS. Here is how I think about it, and the three numbers you need to choose.
tags: [Typography, CSS]
draft: false
---

For a long time, responsive type meant breakpoints. Sixteen pixels on a phone, eighteen on a tablet, twenty on a laptop, each jump landing with a small thud. It worked, but the in-between sizes were always slightly wrong.

Fluid type removes the thud. The text grows smoothly with the width of the screen, between a minimum and a maximum you choose. It takes one line of CSS, and most of the fear around it comes from how that line looks.

## The one line

```
font-size: clamp(1rem, 0.909rem + 0.455vw, 1.25rem);
```

Read it as three values: never smaller than this, ideally this, never larger than this. The middle value is the only strange one. It mixes a fixed part (`rem`) with a part that follows the viewport (`vw`), which is what makes the size slide.

That example goes from 16 pixels on a 320 pixel screen to 20 pixels on a 1200 pixel screen. I did not work the middle value out by hand, and you should not either. The reference for [clamp() on MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/clamp) explains the function, and my own [Type Scale tool](/lab/type-scale) does the arithmetic.

## The three decisions

The maths is a solved problem. The design decisions are not, and there are only three.

1. **The smallest size.** What does body text need to be on a narrow phone? For most typefaces, 16 pixels. Go lower only with a good reason.
2. **The largest size.** What is comfortable on a wide screen at arm's length? Usually between 18 and 21 pixels for body text.
3. **Where it stops.** Pick the widths where scaling begins and ends. Outside that range the text holds still.

That is the whole brief for one size of text.

## Scale the scale

A single fluid size is useful. A fluid *scale* is where it gets good.

On a phone, headings should be only a little larger than body text, because there is no room for drama. On a wide screen they can be much larger. So the ratio between steps should change too: something tight like 1.2 at the small end, something generous like 1.333 at the large end.

Each step then gets its own `clamp()`, and the whole hierarchy breathes in and out together.

> Good fluid type is not about text getting bigger. It is about contrast between sizes growing as the space does.

## Things that go wrong

- **Using only `vw`.** Text sized purely in viewport units ignores the reader's zoom and font settings. Always keep a `rem` part in the middle value.
- **Scaling everything.** Captions and labels rarely need to grow. I usually leave the smallest steps fixed.
- **Forgetting line length.** Bigger text in a column that is also getting wider can still end up with far too many characters on a line. Set a maximum width in `ch` and let it hold.
- **Too many steps.** Six sizes is plenty. If a design needs nine, it probably needs editing instead.

## Where I use it

Everywhere, now. The scale is part of [Trama](/work/trama), the small system under all my projects, so every site starts with type that already behaves. It is one of those rare techniques that is less code, less maintenance and better typography at the same time. I would be suspicious too, if I had not been using it for three years.
