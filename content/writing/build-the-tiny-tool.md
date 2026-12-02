---
title: Build the tiny tool
date: 2026-02-17
summary: Some of the most useful things I have made took an afternoon and do exactly one job. A case for small, single-purpose tools, and how to know when to build one.
tags: [Tools, Process]
draft: false
---

There is a folder on my computer called `small`. It holds about forty tiny programs. One turns a colour into a full palette. One checks whether two colours can be read together. One draws an easing curve and tells me how it will feel.

None took more than a day. I use most of them every week. If I worked out an hourly return on everything I have ever built, that folder would win easily.

## What counts as tiny

A tiny tool does one job, on one screen, with no login and no settings page. You open it, do the thing, copy the result and leave. If it needs documentation, it is no longer tiny.

The eight tools in my [Lab](/lab) are the tidied-up, public versions of things from that folder. The [contrast checker](/lab/contrast) started as twelve lines in a scratch file. The [Easing Lab](/lab/easing) began because I was tired of guessing at four numbers.

## When to build one

I use a simple test. I build a tool when I have done the same fiddly thing by hand three times and expect to do it a fourth.

- **Once** is just work.
- **Twice** is a coincidence.
- **Three times** is a pattern, and patterns can be automated.

The other signal is irritation. If an existing tool makes me sign in, close a pop-up and decline a newsletter before it converts a colour, I will happily spend an hour making sure I never see it again.

## Why they are worth it

**They make you understand the thing.** You cannot write a contrast checker without learning how contrast is actually calculated. After building mine I stopped guessing which greys would pass. I just knew.

**They are finishable.** Client projects take months and end in compromise. A tiny tool can be designed, built and shipped before dinner. That feeling is worth protecting.

**They are a playground with a purpose.** A small tool is the safest place to try a new technique. I learned WebGL by making a gradient toy, not by reading about it.

> A tiny tool is a sketchbook that happens to be useful.

## How to keep them tiny

This is the hard part. Tools want to grow. Someone suggests a feature, it sounds reasonable, and six months later there is an account system.

My rules:

1. **One job.** If I can describe a second job, that is a second tool.
2. **No saved state unless it hurts without it.** Remembering the last value is fine. Projects, folders and sharing are not.
3. **The output is copyable.** A line of CSS, an SVG, a number. Something that goes straight back into the real work.
4. **It loads instantly.** No framework ceremony for a single slider. Plain code, small files.

## The quiet benefit

Clients rarely see these tools, but they feel them. The type on their site scales well because I once spent an afternoon on a calculator. Their colours are readable because checking takes me four seconds.

Craft is mostly the sum of small things you no longer have to think about. Tiny tools are how I stop thinking about them. If you make things for a living, start a folder called `small`.
