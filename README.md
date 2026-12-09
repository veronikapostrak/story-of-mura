# The Story of Mura

An interactive storytelling website about Mura, the fashion brand from Murska Sobota, Slovenia (1925–2009).

Created as part of a master's thesis at FH JOANNEUM Graz, 2026. Concept, design and text: Veronika Poštrak.

## Tech Stack

- **Vite+ (`vp`)** — unified build, dev server, linting (Oxlint), formatting (Oxfmt), and type-checking
- **TypeScript** — modular per-chapter architecture (`src/chapters/`, `src/core/`, `src/data/`)
- **GSAP + ScrollTrigger** — scroll-linked chapter lifecycle & loader animation
- **Modular CSS** — clean per-chapter stylesheets (`src/styles/`)

## Development

```bash
vp install   # install dependencies
vp dev       # start local dev server
vp check     # run formatting, linting, and type checks
vp build     # build production bundle to dist/
vp preview   # preview production build locally
```
