# SEO keyword map (2026-12-12)

Search intents for makerfaire.in, reasoned from the domain (no keyword-volume tool was used: treat
priorities as judgement, and re-check against Google Search Console queries once the site has traffic).

Rules: answer-first copy, no stuffing, no hidden text, no `meta keywords` tag. Facts come from `EVENT`
(`shared/faire.ts`), the sprint schedule (`shared/mwm/schedule.ts`) and `COMMUNITY_PARTNERS`
(`shared/partners.ts`). Titles live in each page's `useSiteSeo()`, JSON-LD in `shared/seo/jsonld.ts`.

## Per page

| Page | Primary | Secondary | Intent | Where used |
|---|---|---|---|---|
| `/` | Maker Faire Kochi 2027 | Maker Faire Kerala, Maker Faire India 2027, maker event Kochi, things to do in Kochi February 2027, Chakola Mill / Kalamassery events, robotics / DIY electronics / STEM fair Kochi | Navigational + local event (when, where, is it free) | Title, description, H1 (hero), Visit FAQ (`VisitFaq.vue`), Event JSON-LD (`name`, `location` with address + geo, `keywords`, `audience`), FAQPage, geo meta, llms.txt |
| `/interestform` | exhibit at Maker Faire Kochi | student project exhibition Kerala, run a workshop Kochi, volunteer Kochi event | Transactional (take part) | Title, description, form intro |
| `/volunteer` | Maker Faire Kochi volunteer | media volunteer Kerala, videographer / designer volunteer Kochi | Transactional | Title, description |
| `/media-pack` | Maker Faire Kochi media pack | share card, Maker Faire Kochi logo | Navigational | Title, description |
| `/makewithmakey` | Make with Makey build sprint | online hackathon India, hardware hackathon Kerala, maker challenge, Hacktoberfest-style sprint, ESP32 / Raspberry Pi Pico projects | Informational → sign-up | Title, description, H1, How it works (HowTo JSON-LD), Sprint FAQ (FAQPage), sprint Event JSON-LD (`keywords`, `audience`, weekly `subEvent`s), llms.txt |
| `/makewithmakey/guide` | Make with Makey rules | hackathon judging rubric, open-source hardware documentation, README template | Informational | Title, description, Quick facts `<dl>`, section headings |
| `/makewithmakey/events` | maker events Kerala | makerspace Kochi events, build day Kerala, Arduino / Raspberry Pi / PCB workshop Kerala | Local discovery | Title ("Maker Events in Kerala"), description, ItemList of Event JSON-LD (venue + district + Kerala) |
| `/makewithmakey/events/map` | maker community map Kerala | makers by district | Exploratory | Title, description (district names) |
| `/makewithmakey/events/request`, `/host` | host a build day | college tech event Kerala, makerspace workshop | Transactional (organisers) | Titles, descriptions |
| `/makewithmakey/challenges/<n>` | the week's title + "Make with Makey" | the brief's topic (To be revealed, To be revealed...) | Informational | Title, description, breadcrumb |
| entry / passport pages | project title / maker name | — | Navigational (shared links) | Title, clamped summary, breadcrumb |

## Community partners (owner-confirmed 2026-12-12)

TinkerHub, TinkerSpace, MakerGram, Kerala Startup Mission (KSUM) and Fab Lab Kerala. TinkerHub Foundation,
MakerGram and KSUM are also the Faire's organizers (`ORGANIZERS`). Their names appear only where they are
true: the visible "Community partners" line (homepage Visit section, sprint FAQ section), the existing
organizer credits, Event `contributor` / sprint WebPage `mentions` JSON-LD, and llms.txt. Never in titles or
meta descriptions as bait, never as hidden text or keyword lists, never as `sponsor`/`funder` (roles are not
published).

Adjacent searches we answer with our own terms: people searching "TinkerHub events", "TinkerSpace Kochi",
"MakerGram", "KSUM Fab Lab", "makerspace Kochi" are looking for Kerala's maker and tinkering communities;
the pages answer with generic phrases ("Kerala’s maker community", "makers across Kerala", "college or
makerspace") plus the honest partner line.

## Not used

- `meta keywords` (ignored by search engines).
- "Maker Faire India" as a claim: this is Maker Faire Kochi; the phrase appears only as a search intent here.
