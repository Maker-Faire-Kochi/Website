/**
 * /llms.txt and /llms-full.txt (the llms.txt convention: an H1, a blockquote summary, then sections of
 * links with one-line notes), generated from the same facts the pages use: EVENT, the sprint schedule and
 * the visible FAQs. Public facts only: no sealed briefs (server-only), no participant data.
 */
import { CONTACT_EMAIL, EVENT, INSTAGRAM_URL, LICENSOR, ORGANIZERS, SITE_ORIGIN } from '../faire'
import { SPRINT_PATH } from '../site-pages'
import {
  AWARDS, CLAIM_NOTE, finalMinute, istMidnight, LICENCES, MAX_TEAM_SIZE, REVIEW_HOURS, REWARDS, RUBRIC, rules, SEALED,
  SPRINT_NAME, sprintDates, STEPS, TOP_PRIZE, weeklyRhythm, type Sprint,
} from '../mwm/schedule'
import { COMMUNITY_PARTNERS } from '../partners'
import { FAIRE_FAQ, sprintFaq } from './faq'

const url = (path: string) => SITE_ORIGIN + path
/** Dates with the year, so a quoted line is never ambiguous ("Monday 14 December 2026"). */
const day = (date: Date | null) => !date ? SEALED : new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
}).format(date).replace(',', '')
const deadline = (sprint: Sprint) => `${day(finalMinute(sprint))}, 23:59 IST`
const link = (title: string, path: string, note: string) => `- [${title}](${url(path)}): ${note}`
const organizers = ORGANIZERS.map(o => ('alternateName' in o ? `${o.name} (${o.alternateName})` : o.name)).join(', ')

const summary = (sprint: Sprint) => `> ${EVENT.name} is Kerala’s first licensed Maker Faire: free maker exhibits, hands-on workshops and live `
  + `demonstrations on ${EVENT.dateLabel} at ${EVENT.venueLabel}, North Kalamassery, Kochi, Kerala, India. Before it, `
  + `${SPRINT_NAME} is a free online build sprint (kick-off ${day(sprint.weeks[0]!.opens)}, challenge weeks ${sprintDates(sprint)}) with one `
  + 'real-world challenge a week and physical swag for every accepted build.'

function faireFacts(): string[] {
  return [
    '## Maker Faire Kochi 2027: key facts',
    '',
    `- Dates: ${EVENT.dateLabel}. ${EVENT.gatesLabel}.`,
    `- Venue: ${EVENT.venueLabel}, ${EVENT.streetAddress}, ${EVENT.placeLocality}, ${EVENT.placeRegion} ${EVENT.postalCode}, India (${EVENT.venueMapUrl}).`,
    `- Coordinates: ${EVENT.latitude}, ${EVENT.longitude}.`,
    `- Admission: ${EVENT.admissionLabel}.`,
    `- What: ${EVENT.description}`,
    `- Organized by ${organizers}; licensed from ${LICENSOR.name}.`,
    `- Contact: ${CONTACT_EMAIL} · Instagram ${INSTAGRAM_URL}`,
  ]
}

function sprintFacts(sprint: Sprint): string[] {
  return [
    `## ${SPRINT_NAME}: key facts`,
    '',
    `- What: a free online build sprint before Maker Faire Kochi. Anyone can enter, from anywhere, solo or in a team of up to ${MAX_TEAM_SIZE}.`,
    `- Dates: kick-off and Week 0 warm-up ${day(sprint.weeks[0]!.opens)}; challenge weeks ${sprintDates(sprint)}. Final submission deadline: ${deadline(sprint)}.`,
    `- Weeks: ${sprint.weeks.map(w => w.opens ? `Week ${w.id} “${w.title}” (opened ${day(w.opens)})` : `Week ${w.id}: ${SEALED.toLowerCase()}`).join('; ')}. A new challenge drops every Monday and stays open until the final deadline.`,
    `- How to take part: ${STEPS.map((s, i) => `${i + 1}. ${s.title}: ${s.text}`).join(' ')}`,
    `- Rewards (one per accepted challenge build): ${REWARDS.map(r => `${r.builds} = ${r.reward}`).join('; ')}. The Week 0 warm-up stamps the maker passport but earns no swag.`,
    `- Top prize: ${TOP_PRIZE.text}`,
    `- Claiming: ${CLAIM_NOTE}`,
    `- Review: a reviewer responds within ${REVIEW_HOURS} hours.`,
    `- Build days: ${weeklyRhythm(sprint)[1]!.text}`,
  ]
}

const faireLinks = [
  link('Maker Faire Kochi 2027', '/', 'dates, venue, what to see, how to take part, visitor FAQ'),
  link('Get involved', '/interestform', 'register interest in exhibiting, running a workshop, volunteering or partnering'),
  link('Media team volunteer', '/volunteer', 'join the media team (video, editing, writing, design)'),
  link('Media pack', '/media-pack', 'make an “I’m going” share card and download the official logos'),
]

const sprintLinks = (sprint: Sprint) => [
  link(SPRINT_NAME, SPRINT_PATH, 'the sprint: how it works, rewards, timeline, challenges, build days, FAQ'),
  link('Sprint guide', `${SPRINT_PATH}/guide`, 'documentation checklist, judging and awards, rules, guidelines, a week of the sprint'),
  link('Register', `${SPRINT_PATH}/register`, 'sign in and get a maker passport'),
  link('Submit a build', `${SPRINT_PATH}/submit`, 'submit a public GitHub repository for a challenge week'),
  link('Community events', `${SPRINT_PATH}/events`, 'upcoming build days, workshops, meetups and talks across Kerala'),
  link('Community map', `${SPRINT_PATH}/events/map`, 'events, makers and published builds by Kerala district'),
  link('Request an event', `${SPRINT_PATH}/events/request`, 'host a build day, workshop or meetup'),
  link('Host kit', `${SPRINT_PATH}/host`, 'run a build day at a college or makerspace'),
  ...sprint.weeks.map(w => link(`Week ${w.id}: ${w.title}`, `${SPRINT_PATH}/challenges/${w.id}`, w.opens ? `challenge brief (opened ${day(w.opens)})` : 'the challenge appears here when it opens')),
]

const partners = COMMUNITY_PARTNERS.map(p => `- [${p.name}${'alternateName' in p ? ` (${p.alternateName})` : ''}](${p.url})`)

const optional = [
  link('Full text for language models', '/llms-full.txt', 'every fact above plus rules, judging, awards and both FAQs'),
  link('Sitemap', '/sitemap.xml', 'every public page, including published builds'),
]

export function llmsTxt(sprint: Sprint): string {
  return [
    `# ${EVENT.name}`,
    '',
    summary(sprint),
    '',
    ...faireFacts(),
    '',
    ...sprintFacts(sprint),
    '',
    '## Maker Faire Kochi pages',
    '',
    ...faireLinks,
    '',
    `## ${SPRINT_NAME} pages`,
    '',
    ...sprintLinks(sprint),
    '',
    '## Community partners',
    '',
    'Maker Faire Kochi and Make with Makey are built with Kerala’s maker community:',
    '',
    ...partners,
    '',
    '## Optional',
    '',
    ...optional,
    '',
  ].join('\n')
}

const qa = (items: readonly { q: string, a: string }[]) => items.flatMap(({ q, a }) => [`### ${q}`, '', a, ''])

export function llmsFullTxt(sprint: Sprint): string {
  return [
    llmsTxt(sprint).trimEnd(),
    '',
    '## Visitor FAQ',
    '',
    ...qa(FAIRE_FAQ),
    `## ${SPRINT_NAME} FAQ`,
    '',
    ...qa(sprintFaq(sprint)),
    `## ${SPRINT_NAME} rules`,
    '',
    ...rules(sprint).map(rule => `- ${rule}`),
    '',
    '## Judging rubric',
    '',
    ...RUBRIC.map(r => `- ${r.criterion}: ${r.weight}%`),
    '',
    '## Awards',
    '',
    ...AWARDS.map(a => `- ${a.title}: ${a.text}`),
    '',
    '## Build days (Maker Corners, Kochi and Calicut)',
    '',
    ...sprint.weeks.map(({ id, build }) => build ? `- ${day(istMidnight(build.date))}: ${build.event}. ${build.what}.` : `- Week ${id}: ${SEALED.toLowerCase()}.`),
    '',
    '## Weekly rhythm',
    '',
    ...weeklyRhythm(sprint).map((r, i, all) => `- ${i === all.length - 1 ? deadline(sprint) : r.day}: ${r.text}`),
    '',
    '## Licences',
    '',
    `- Code: ${LICENCES.code}. Hardware and design files: ${LICENCES.hardware}.`,
    '',
  ].join('\n')
}
