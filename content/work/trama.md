---
title: The small design system behind every site I ship
summary: Trama is my own starter kit: design tokens, twenty-four components and plain documentation. It exists so that I can spend a project's time on the parts that are different.
services: [Design tokens, Component library, Documentation]
timeline: Ongoing since 2023
stats: ["24 | components", "11 kB | CSS for the whole kit", "7 | client sites built on it", "3 days | saved at the start of a project"]
cover: A close view of thick violet, indigo and lilac threads woven over and under each other
wide: Paper swatches and chips in violet and lilac laid out on a strict grid beside a steel ruler
---

## The brief

For years I started every project by rebuilding the same things. A button. A form field with a proper error state. A grid. A way to make headings scale. Each time slightly differently, each time with one new bug.

In 2023 I gave myself a brief, as if I were a client: **build the boring parts once, properly, and never think about them again.**

Trama is the result. The name is Portuguese for the weft of a fabric, the threads that run across and hold the rest together.

## The approach

Most design systems are made for large teams, and they grow to match. Mine has one user and has to stay small enough to hold in my head. So I set three rules before writing anything.

1. **Tokens first.** Colour, type, space and motion are named values. A new brand is a new set of tokens, not a new stylesheet.
2. **Plain CSS.** Components are HTML and CSS wherever that is enough, and it is enough more often than people expect. JavaScript arrives only for behaviour.
3. **No component without a second use.** If I have only needed something once, it stays in that project.

That third rule is the one that keeps the kit at twenty-four components after three years.

> A system is finished not when there is nothing left to add, but when you stop being tempted.

## What is inside

- **A fluid type scale** built on `clamp()`, so text sizes itself between a phone and a wide monitor without breakpoints. The public version of the calculator lives in the Lab as [Type Scale](/lab/type-scale).
- **A colour model** with roles rather than names: surface, text, accent, line. Each brand palette is checked for contrast before it is allowed in. That checker became a Lab tool too: [Contrast](/lab/contrast).
- **Motion tokens**: four durations and three easing curves, with a reduced-motion variant for each. I tune them in the [Easing Lab](/lab/easing).
- **Twenty-four components**, from the obvious (button, field, dialog) to the ones every site ends up needing (skip link, prose block, responsive table).
- **Documentation in Markdown**, one page per component, written for a future version of me who has forgotten everything.

## Details that mattered

**Accessibility is the default state.** Every component ships with focus styles, keyboard behaviour and sensible labels already in place. Doing it once in the kit is far cheaper than remembering it on every project.

**It is deliberately plain.** Trama has almost no visual opinion. The components are well-proportioned grey boxes until a set of brand tokens arrives. That is what lets the same kit sit under a [guesthouse](/work/casa-irere) and a [type foundry](/work/marimbondo-type) without either looking like the other.

**Deleting is part of maintenance.** Twice a year I go through the kit and remove what the last few projects did not use. It has shrunk two years out of three.

## The result

Seven client sites now run on Trama. The whole kit is about 11 kB of CSS, and a new project gets from an empty folder to a styled, accessible first page in an afternoon. I used to spend the best part of a week getting there.

The better result is harder to measure. Because the foundations are settled, the conversation with a client starts at the interesting part: what makes this project unlike the others.

## What I learned

The hard part of a small system is not building it. It is saying no to the fifth kind of card.
