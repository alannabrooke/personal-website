---
title: An identity that draws itself from the music
summary: Sobretom is a three-night festival of experimental music. Instead of a logo, I designed a set of rules that turns each artist's sound into a mark of their own.
services: [Brand identity, Generative design, Motion, Web]
timeline: 6 weeks, 2025
stats: ["40 | artists and one mark each", "312 | unique posters printed", "1 | rule set", "3 | nights"]
cover: Concentric pink and white rings vibrating on black, like a sound wave seen from above
wide: A street wall at night covered in posters, each a different pattern of pink and black rings
---

## The brief

Sobretom is three nights of music that does not sit still: tape loops, prepared piano, a person playing a bicycle wheel. The organisers came to me six weeks before the first edition with a name, a venue and a strong feeling that a normal logo would be wrong.

They were right. A fixed mark would be the only predictable thing at the whole festival.

The brief became a question. **Can the identity behave like the music: the same instrument, played differently every time?**

## The approach

I designed a system instead of a symbol. It has three parts.

- **A grid of rings.** Every mark is drawn on the same structure: concentric rings, divided into segments, like a record cut into slices.
- **A set of rules.** Segments grow, thin, rotate or drop out depending on a few numbers.
- **A source for the numbers.** For each artist, the numbers come from thirty seconds of their own recording: how loud, how bright, how regular.

Feed in a drone and you get a heavy, slow, almost closed circle. Feed in something percussive and the rings shatter into dashes. Forty artists, forty marks, one family.

The festival's own mark is simply the system at rest: every ring complete, nothing playing yet.

> I did not design the logo. I designed the instrument, and then forty musicians played it.

## Details that mattered

**It had to work in one colour.** Festival budgets are festival budgets. Everything is black plus one hot pink, chosen because it survives cheap printing and looks slightly wrong on purpose.

**Type stays out of the way.** One grotesque, two sizes, always set flush left at the bottom. The marks are loud enough. The lettering only has to tell you where and when.

**Every poster is different.** The street posters were printed digitally, so I generated a unique composition for each sheet: 312 of them. Walking past a wall of posters, you see the system moving. I built the generator as a small browser tool, a rougher cousin of the [Poster Machine](/lab/poster) in my Lab.

**The organisers could run it without me.** This mattered most. The generator is a single web page with a few sliders and an export button. When two artists joined the line-up the week before, the team made their marks in ten minutes and sent them to print.

**Motion is the system, slowed down.** On screens inside the venue, each mark is redrawn live from the sound in the room. No animation was keyframed. The rings simply listen.

A short list of things the system produced, all from the same rules:

1. Forty artist marks and the festival mark.
2. 312 street posters and three large-format ones.
3. Wristbands, with a different ring pattern for each night.
4. The programme, the website and the stage screens.

## The result

The first edition sold out two of its three nights. I cannot claim the posters did that, and I will not try. What I can say is that people photographed the walls, artists used their marks on their own channels, and several posters left the street faster than they went up.

The organisers have since used the generator for a second edition without calling me, which is the best review a system can get.

## What I learned

Generative work needs tighter rules than fixed work, not looser ones. The first version had eleven parameters and produced mostly noise. The final one has four. Constraint is what makes variety read as a family, which I wrote more about in [Constraints are the brief](/writing/constraints-are-the-brief).
