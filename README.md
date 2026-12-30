<p align="center">
  <a href="https://makerfaire.in/">
    <img src="public/img/logo/mf-kochi-long@2x.webp" alt="Maker Faire Kochi" width="420">
  </a>
</p>

<h1 align="center">Maker Faire Kochi 2027</h1>

<p align="center">
  <strong>Where are the makers?</strong><br>
  Kerala’s first Maker Faire · 5–6 February 2027 · The Grounds @ Chakola Mill, Kochi · Free entry
</p>

<p align="center">
  <a href="https://github.com/Maker-Faire-Kochi/Website/commits/main"><img alt="Cloudflare build" src="https://img.shields.io/github/check-runs/Maker-Faire-Kochi/Website/main?nameFilter=Workers%20Builds%3A%20maker-faire-kochi-landing-page&label=cloudflare%20build&logo=cloudflare&logoColor=white"></a>
  <a href="https://makerfaire.in/"><img alt="Website" src="https://img.shields.io/website?url=https%3A%2F%2Fmakerfaire.in&label=makerfaire.in"></a>
  <img alt="Nuxt 4" src="https://img.shields.io/badge/Nuxt-4-00DC82?logo=nuxt&logoColor=white">
  <img alt="three.js" src="https://img.shields.io/badge/three.js-0.186-000000?logo=threedotjs&logoColor=white">
</p>

<p align="center">
  <a href="https://makerfaire.in/"><img src="docs/img/readme/homepage.webp" alt="The makerfaire.in homepage: the headline Where are the makers?, the event facts, and robots playing football on a yellow diorama board" width="800"></a>
</p>

This is the source of **[makerfaire.in](https://makerfaire.in/)**, the public website for Maker Faire
Kochi 2027: a festival of invention, creativity and hands-on learning, where inventors, engineers,
crafters, students and hobbyists show what they make, and how.

Maker Faire Kochi is collectively run by communities. Its community partners are **TinkerHub**,
**TinkerSpace**, **MakerGram**, **Kerala Startup Mission** and **Fab Lab Kerala**, giving Kerala’s Fab Labs, tinkering labs, campuses and
maker communities a shared public stage.

## The event

| | |
|---|---|
| **When** | 5–6 February 2027, gates 9:00 AM IST |
| **Where** | [The Grounds @ Chakola Mill, Kochi, Kerala](https://maps.app.goo.gl/2oxa6AnE5HrnsaJ17) |
| **Admission** | Free entry |
| **Register** | [Maker Faire Kochi 2027 on events.makerfaire.in](https://events.makerfaire.in/makerfaire/g/maker-faire-kochi-2027) |
| **Take part** | [makerfaire.in/interestform](https://makerfaire.in/interestform) (makers, workshops, exhibits) |
| **Volunteer** | [makerfaire.in/volunteer](https://makerfaire.in/volunteer) |
| **Contact** | [makerfairekochi@gmail.com](mailto:makerfairekochi@gmail.com) · [Instagram @makerfairekochi](https://instagram.com/makerfairekochi) |

## Screenshots

| | |
|---|---|
| <a href="https://makerfaire.in/makewithmakey"><img src="docs/img/readme/make-with-makey.webp" alt="The Make with Makey landing page: huge black lettering on yellow, with a cheering red Makey"></a><br>**Make with Makey**, the online build sprint | <img src="docs/img/readme/kochi.webp" alt="The Why Kochi chapter: a cheena vala, its fishers and coconut palms on the Fort Kochi backwater"><br>**Why Kochi**, a working cheena vala |
| <img src="docs/img/readme/workshop.webp" alt="The workshop chapter: a carpenter sawing a board at a bench"><br>**Workshop**, a carpenter at the bench | <img src="docs/img/readme/not-found.webp" alt="The 404 page: We ran out of tokens, so we stopped, with Makey slapping his own forehead"><br>**404**, Makey’s facepalm |

## What’s on the site

A single scrolling page told in chapters, each with a **live, interactive three.js drawing**:

- **Hero:** a diorama of robots (Makey, two duck walkers, a wheel-legged balancer and a robot dog)
  playing football. Tap to call them over, or grab one and throw it.
- **What is Maker Faire:** the global network, from the Bay Area in 2006 to 200+ Maker Faires in
  40+ countries.
- **Why Kochi:** a cheena vala worked by two fishers on the Fort Kochi backwater, “the world’s
  longest-running open hardware project”.
- **Where are the makers:** fourteen domains, from Robotics & AI and Electronics to Textiles, Pottery,
  Boats, Nets & Rope, and Cooking & Fermenting.
- **Workshop and Bench:** a carpenter building a stool, and a maker soldering at an electronics bench.
- **Make some noise:** a playable noise machine that drives a pen plotter.
- **Make with Makey:** the build sprint and its swag, from sticker to T-shirt.
- **When:** a split-flap countdown driven by a gear train.

Every drawing has a static poster fallback for reduced motion, Save-Data and browsers without WebGL,
plus keyboard equivalents for every pointer interaction.

### Make with Makey

[`/makewithmakey`](https://makerfaire.in/makewithmakey) is a free online build sprint before the Faire: a
warm-up, then four weekly challenges from 21 December 2026 to 20 January 2027. Makers register once for a
maker passport, submit builds solo or with a teammate, collect stamps and earn swag to claim at the Faire.
It also has a community events list and a map of Kerala (`/makewithmakey/events`).

### Other routes

- `/interestform`: partners and exhibitors, stored in Cloudflare D1
- `/volunteer`: the media-team call
- `/media-pack`: make an “I’m going” share card from your own photo, drawn in the browser and never
  uploaded, plus the official logos as PNG and PDF
- `/admin`: organizers-only dashboard for responses, sprint reviews and event requests
- `/register` and `/join`: redirect to the registration page
- `/cfp`: redirects to the [call for proposals form](https://tally.so/r/xVp5av)

## Tech stack

- [Nuxt 4](https://nuxt.com/) / Vue 3, server-rendered
- [three.js](https://threejs.org/) 0.186: one shared WebGL renderer, scenes in `app/three/`
- Tailwind CSS 4, Dela Gothic One + Inter + Noto Sans Malayalam
- Cloudflare D1 for every form, R2 for proof videos and passport photos, [Clerk](https://clerk.com/) for
  maker and organizer sign-in
- Firebase Analytics + Performance (after consent), Cloudflare Web Analytics, Microsoft Clarity
- Deployed on **Cloudflare Workers** (Workers Builds on every push to `main`)

## Getting started

```bash
npm install
npm run dev          # http://localhost:3000
```

Copy the variables in [`.env.example`](.env.example) (setup in [`server/database/README.md`](server/database/README.md)) into a `.env` to enable the forms
and admin. The homepage runs without them.

### Production build

```bash
npm run build
node .output/server/index.mjs     # or: npm run preview
```

### Checks

There is no test runner; checks are scripts:

```bash
npm run test:three        # robot balance, gait, collisions and every scene
npm run test:contrast     # WCAG contrast for every colour pair the site paints
npm run test:interest     # interest form validation
npm run test:mwm          # Make with Makey schedule, validation, rewards and publication
npm run test:seo          # sitemap, robots, llms.txt and structured data
npm run check:overflow    # (dev server running) no text overflows, 320–3840px wide
npm run posters           # (dev server running) regenerate scene posters in public/img/scenes
```

In development, `/lab/<scene>` shows a single scene on its own.

## Project layout

```
app/
  pages/          index, makewithmakey/, interestform, volunteer, media-pack, admin/, lab/
  components/     page sections (home/), three.js slots and chapters (three/)
  three/          scenes, people, robots, and the shared stage/clock
  modules/        Make with Makey, interest form, media pack and admin dashboard
server/api/       Make with Makey, interest, volunteer and admin endpoints
shared/           validation shared by client and server
supabase/         the retired Supabase schema (history; data copied to D1)
scripts/          tests, screenshots, poster renderer
```

Design and engineering notes for contributors live in [`CLAUDE.md`](CLAUDE.md) and
[`PRODUCT.md`](PRODUCT.md).

## Trademark

Maker Faire is a registered trademark of Make Community LLC. Maker Faire Kochi is independently
organized and operated under license from Make Community LLC.
