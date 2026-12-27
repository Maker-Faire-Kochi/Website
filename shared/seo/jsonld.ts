/**
 * Structured data (schema.org JSON-LD) built from the shared facts only: EVENT, the sprint schedule and
 * public DTOs. Pure functions, so `npm run test:seo` can check the shapes and that nothing private leaks.
 * Every node gets a stable `@id`, so pages can reference each other's nodes.
 */
import { CONTACT_EMAIL, EVENT, FAIRE_SOCIAL_IMAGE, INSTAGRAM_URL, ORGANIZERS, SITE_ORIGIN, SPRINT_SOCIAL_IMAGE } from '../faire'
import { SPRINT_PATH } from '../site-pages'
import { finalLabel, finalMinute, REGISTRATION_OPENS, SPRINT_NAME, STEPS, type Sprint, type Week } from '../mwm/schedule'
import type { PublicEvent } from '../mwm/events'
import { COMMUNITY_PARTNERS } from '../partners'

type Node = Record<string, unknown>

export const ORG_ID = SITE_ORIGIN + '/#organization'
export const WEBSITE_ID = SITE_ORIGIN + '/#website'
export const FAIRE_ID = SITE_ORIGIN + '/#faire'
export const SPRINT_ID = SITE_ORIGIN + SPRINT_PATH + '#sprint'
export const LOGO_PATH = '/img/logo/mf-kochi-square-512.png'

const abs = (path: string) => SITE_ORIGIN + path
const SCHEDULED = 'https://schema.org/EventScheduled'
const OFFLINE = 'https://schema.org/OfflineEventAttendanceMode'
const ONLINE = 'https://schema.org/OnlineEventAttendanceMode'
const IN_STOCK = 'https://schema.org/InStock'

/** An instant as IST wall-clock ISO 8601 (`2026-12-14T00:00:00+05:30`), the way the schedule is published. */
export function istIso(date: Date): string {
  return new Date(date.getTime() + 330 * 60_000).toISOString().slice(0, 19) + '+05:30'
}

/** Serialise for a `<script type="application/ld+json">`: `<` is escaped so text can never close the tag. */
export function jsonLd(data: Node): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}

export function graph(...nodes: Node[]): Node {
  return { '@context': 'https://schema.org', '@graph': nodes }
}

/** The owner-confirmed community partners as plain Organizations (roles unpublished: never sponsor/funder). */
export function communityPartners(): Node[] {
  return COMMUNITY_PARTNERS.map(partner => ({ '@type': 'Organization', ...partner }))
}

const freeOffer = (url: string, validFrom?: string) => ({
  '@type': 'Offer', price: 0, priceCurrency: 'INR', availability: IN_STOCK, url, ...(validFrom ? { validFrom } : {}),
})

export function organization(): Node {
  return {
    '@type': 'Organization',
    '@id': ORG_ID,
    name: 'Maker Faire Kochi',
    url: abs('/'),
    logo: { '@type': 'ImageObject', url: abs(LOGO_PATH), width: 512, height: 512 },
    image: abs(FAIRE_SOCIAL_IMAGE),
    email: CONTACT_EMAIL,
    sameAs: [INSTAGRAM_URL],
    contactPoint: { '@type': 'ContactPoint', contactType: 'general enquiries', email: CONTACT_EMAIL, areaServed: 'IN', availableLanguage: ['en', 'ml'] },
    address: { '@type': 'PostalAddress', addressLocality: EVENT.placeLocality, addressRegion: EVENT.placeRegion, addressCountry: EVENT.placeCountry },
  }
}

export function website(): Node {
  return { '@type': 'WebSite', '@id': WEBSITE_ID, name: 'Maker Faire Kochi', url: abs('/'), inLanguage: 'en-IN', publisher: { '@id': ORG_ID } }
}

/** The Faire's venue, with the coordinates from EVENT. */
export function venue(): Node {
  return {
    '@type': 'Place',
    name: EVENT.venueLabel,
    hasMap: EVENT.venueMapUrl,
    address: {
      '@type': 'PostalAddress',
      streetAddress: EVENT.streetAddress,
      addressLocality: EVENT.placeLocality,
      addressRegion: EVENT.placeRegion,
      postalCode: EVENT.postalCode,
      addressCountry: EVENT.placeCountry,
    },
    geo: { '@type': 'GeoCoordinates', latitude: EVENT.latitude, longitude: EVENT.longitude },
  }
}

export function faireEvent(): Node {
  return {
    '@type': 'Event',
    '@id': FAIRE_ID,
    name: EVENT.name,
    url: abs('/'),
    description: EVENT.description,
    image: [abs(FAIRE_SOCIAL_IMAGE)],
    startDate: EVENT.startsAt,
    endDate: EVENT.endsAt,
    eventStatus: SCHEDULED,
    eventAttendanceMode: OFFLINE,
    location: venue(),
    isAccessibleForFree: true,
    inLanguage: 'en-IN',
    offers: freeOffer(abs('/')),
    organizer: ORGANIZERS.map(organizer => ({ '@type': 'Organization', ...organizer })),
    contributor: communityPartners(),
    audience: { '@type': 'Audience', audienceType: 'Families, students, makers, hobbyists and educators', geographicArea: { '@type': 'State', name: 'Kerala' } },
    keywords: 'Maker Faire, maker event, Kochi, Kerala, robotics, electronics, DIY, crafts, STEM, workshops, makerspace',
  }
}


/** One challenge week: from its drop for seven days (the last one stops at the final deadline). */
function weekEvent(week: Week & { opens: Date }, sprint: Sprint): Node {
  const url = abs(`${SPRINT_PATH}/challenges/${week.id}`)
  return {
    '@type': 'Event',
    name: `${SPRINT_NAME} Week ${week.id}: ${week.title}`,
    url,
    description: `Week ${week.id} of ${SPRINT_NAME}. The challenge opened ${week.opensLabel}; builds are accepted until ${finalLabel(sprint)}.`,
    startDate: istIso(week.opens),
    // Open until the deadline. "A week later" would give away when the next one opens.
    endDate: istIso(finalMinute(sprint)),
    eventStatus: SCHEDULED,
    eventAttendanceMode: ONLINE,
    location: { '@type': 'VirtualLocation', url },
    isAccessibleForFree: true,
    organizer: { '@id': ORG_ID },
  }
}

/** The online sprint, with its weeks as sub-events. Needs `organization()` in the same graph. */
export function sprintEvent(description: string, sprint: Sprint): Node {
  const url = abs(SPRINT_PATH)
  return {
    '@type': 'Event',
    '@id': SPRINT_ID,
    name: SPRINT_NAME,
    alternateName: `${SPRINT_NAME} online build sprint`,
    url,
    description,
    image: [abs(SPRINT_SOCIAL_IMAGE)],
    startDate: istIso(sprint.weeks[0]!.opens ?? REGISTRATION_OPENS),
    endDate: istIso(finalMinute(sprint)),
    eventStatus: SCHEDULED,
    eventAttendanceMode: ONLINE,
    location: { '@type': 'VirtualLocation', url },
    isAccessibleForFree: true,
    inLanguage: 'en-IN',
    offers: freeOffer(abs(`${SPRINT_PATH}/register`), istIso(REGISTRATION_OPENS)),
    organizer: { '@id': ORG_ID },
    audience: { '@type': 'Audience', audienceType: 'Students, makers, hobbyists and engineers' },
    keywords: 'online build sprint, hardware hackathon, maker challenge, open-source hardware, ESP32, Raspberry Pi Pico, Kerala, India',
    // Only weeks that have opened: the others are still to be revealed.
    subEvent: sprint.weeks.flatMap(week => week.opens ? [weekEvent({ ...week, opens: week.opens }, sprint)] : []),
  }
}

export function webPage(path: string, name: string, description: string, extra: Node = {}): Node {
  return {
    '@type': 'WebPage', '@id': abs(path) + '#webpage', url: abs(path), name, description,
    inLanguage: 'en-IN', isPartOf: { '@id': WEBSITE_ID }, ...extra,
  }
}

export interface Faq { q: string, a: string }

export function faqPage(items: readonly Faq[], path: string): Node {
  return {
    '@type': 'FAQPage',
    '@id': abs(path) + '#faq',
    mainEntity: items.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  }
}

/** "How it works" on the sprint landing: register, build, document, submit. */
export function sprintHowTo(): Node {
  return {
    '@type': 'HowTo',
    '@id': abs(SPRINT_PATH) + '#how',
    name: `How to take part in ${SPRINT_NAME}`,
    step: STEPS.map((step, i) => ({ '@type': 'HowToStep', position: i + 1, name: step.title, text: step.text, url: abs(SPRINT_PATH) + '#how' })),
  }
}

export interface Crumb { name: string, path: string }

/** Home is always the first crumb. */
export function breadcrumbList(items: readonly Crumb[]): Node {
  const crumbs = [{ name: 'Maker Faire Kochi', path: '/' }, ...items]
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, i) => ({ '@type': 'ListItem', position: i + 1, name: crumb.name, item: abs(crumb.path) })),
  }
}

/** A community event from its PUBLIC shape only (`toPublicEvent`): never contact or review fields. */
export function communityEvent(event: PublicEvent): Node {
  const inKerala = event.district !== 'Elsewhere'
  return {
    '@type': 'Event',
    name: event.title,
    description: event.description,
    url: abs(`${SPRINT_PATH}/events/map?event=${encodeURIComponent(event.id)}`),
    startDate: event.starts_at,
    endDate: event.ends_at,
    eventStatus: SCHEDULED,
    eventAttendanceMode: OFFLINE,
    location: {
      '@type': 'Place',
      name: event.venue_name,
      hasMap: event.maps_link,
      address: {
        '@type': 'PostalAddress',
        streetAddress: event.address,
        ...(inKerala ? { addressLocality: event.district, addressRegion: 'Kerala', addressCountry: 'IN' } : {}),
      },
    },
    organizer: { '@type': 'Organization', name: event.org_name, ...(event.org_website ? { url: event.org_website } : {}) },
    superEvent: { '@id': SPRINT_ID },
  }
}

export function communityEventList(events: readonly PublicEvent[]): Node {
  return {
    '@type': 'ItemList',
    '@id': abs(`${SPRINT_PATH}/events`) + '#events',
    name: `Upcoming ${SPRINT_NAME} community events`,
    numberOfItems: events.length,
    itemListElement: events.map((event, i) => ({ '@type': 'ListItem', position: i + 1, item: communityEvent(event) })),
  }
}

/** A meta description from free text: one line, cut at a word to at most `max` characters. */
export function clampDescription(text: string | null | undefined, max = 160): string | undefined {
  const line = text?.replace(/\s+/g, ' ').trim()
  if (!line) return undefined
  if (line.length <= max) return line
  const cut = line.slice(0, max - 1)
  return cut.slice(0, cut.lastIndexOf(' ') > max / 2 ? cut.lastIndexOf(' ') : cut.length).replace(/[\s,.;:–—-]+$/, '') + '…'
}
