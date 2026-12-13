---
title: chavi-viz
description: An npm package that draws keyboard layouts and keymaps as accessible HTML that needs no JavaScript.
slug: chavi-viz
publishedAt: '2026-12-12'
tags: ['TypeScript', 'CSS', 'Node.js', 'Astro']
sourceUrl: https://github.com/Amorpheuz/chavi-viz
liveUrl: https://chavi.amorpheuz.dev/
image: /images/projects/chavi-viz/board.png
imageAlt: A 65% keyboard drawn by chavi-viz, with shaded modifiers and a solid ISO Enter
---

chavi-viz draws a keyboard on a web page: where each key sits, what it does, and what changes on every layer. I built it to show my own keyboards on this site, and made it a package so that it works on any other site. Read the docs at [chavi.amorpheuz.dev](https://chavi.amorpheuz.dev/), or try it in the [playground](https://chavi.amorpheuz.dev/playground/).

Source code: [Amorpheuz/chavi-viz](https://github.com/Amorpheuz/chavi-viz). Install it from [npm](https://www.npmjs.com/package/chavi-viz).

- A 65% board with an ISO Enter, in the theme that ships with the package

![A 65% keyboard drawn by chavi-viz, with shaded modifiers and a solid ISO Enter](/images/projects/chavi-viz/board.png)

## What it draws

- Split boards, rotated keys, staggered columns, and ISO Enter, each where it sits on the real board.
- Every layer of a keymap, along with holds, layer keys, and a legend.
- Light and dark modes, following the colours of the page around it.

## How it works

- `render` takes two JSON files, a layout and a keymap, and returns a string of HTML. It fits React, Vue, Svelte, Astro, or a static page, and has no runtime dependencies.
- Layers switch with plain radio buttons and CSS, so the board works with JavaScript turned off.
- A screen reader reads the keys as a list, row by row, with one list for each half of a split board. When the order is a close call, chavi-viz warns the author, who can set it by hand.
- Importers turn a VIA or Vial board definition and its saved keymap into a layout and a keymap. Importing again keeps edits made by hand wherever the firmware has not changed.
- A command-line tool imports, validates, and renders boards, and JSON Schemas check the files in an editor.
