---
title: Making a treasury dashboard calm enough to trust
summary: Oriba helps small exporters manage money in several currencies. I redesigned its dashboard so a founder can see what needs doing today without reading forty numbers first.
services: [Product design, Data visualisation, Design system, Front-end]
timeline: 14 weeks, 2024
stats: ["38% | faster to a first payment", "62 to 19 | components after the audit", "AA | contrast on every chart"]
cover: A slab of deep green ceramic embossed with a ring chart, three bars and a rising line
wide: Rounded bars of different heights in green and mint, standing like a physical bar chart
---

## The brief

Oriba is a treasury tool for small exporters: companies that sell in one currency, pay suppliers in another, and do the maths at midnight. The product worked. The dashboard, though, had grown one widget at a time for three years, and it showed.

The home screen had forty-one numbers on it. New customers took a long time to make their first payment, and support kept hearing the same sentence: "I am not sure what I am looking at."

I was asked to redesign the dashboard and leave the team with a system they could keep building on.

## The approach

I spent the first two weeks watching people use it. Not interviews, just screen recordings and a notebook. A pattern showed up quickly. People opened the dashboard to answer one of three questions:

- How much do I have, in each currency?
- What is about to happen to it?
- Is there something I need to do today?

Everything else was a detail they went looking for afterwards. So the new home screen answers those three questions, in that order, and nothing else.

Balances sit at the top, one line per currency, with no decoration. Below them, a single timeline shows money arriving and leaving over the next thirty days. The third block is a short list of actions, written as plain sentences: "Approve the payment to your supplier in Porto. It is due on Friday."

> A dashboard is not a place to show everything you know. It is a place to show what matters before the coffee goes cold.

## Details that mattered

**Numbers are typography.** Every figure uses tabular numerals, so columns line up and nothing jitters when a rate updates. Currency codes are set smaller and lighter than the amounts. It sounds minor. It is most of the calm.

**Charts had to pass.** The old charts leaned on red and green alone. I rebuilt the palette so every series passes AA contrast against the background and can be told apart without colour, using line style and direct labels. I checked each pair with the same [contrast checker](/lab/contrast) I use on every project.

**Motion explains, then stops.** When a rate changes, the number rolls once and settles. No pulsing, no confetti. The team and I tuned those transitions in an afternoon with a small [easing tool](/lab/easing), then wrote the values into tokens so nobody has to guess later.

**The audit was the real project.** The product had sixty-two components, including nine kinds of button. I mapped every one, merged the duplicates and ended with nineteen. Each has one job, documented on one page, with the accessible behaviour written down:

1. What it is for, in a sentence.
2. What it looks like in every state, including empty and broken.
3. How it works with a keyboard and a screen reader.

I built the components in the team's own React codebase, working alongside two of their engineers, so nothing had to be translated from a design file.

## The result

The new dashboard rolled out to all customers over three weeks. The time from signing up to making a first payment dropped by 38 percent. Support tickets tagged "confused by dashboard" went quiet enough that the team retired the tag.

The part I am proudest of is less visible. Four months after I left, the team shipped a new feature using only the nineteen components, and it looked like it had always been there. That is what a system is for.

## What I learned

Removing a number from a financial product is a negotiation. Every figure has an owner. What worked was not arguing about taste, but showing a recording of a customer scrolling past it.
