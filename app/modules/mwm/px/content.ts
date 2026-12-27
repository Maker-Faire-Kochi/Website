/**
 * Every word of the Make with Makey landing, once. The four 8-bit layouts all read it, so none can lose a fact.
 * The words are the ones already published on the print landing (../landing/MwmLanding.vue). **bold** and [link](href)
 * are read by PxRich.vue. The FAQ questions must match shared/seo/faq.ts (npm run test:seo).
 * THIS REPOSITORY IS PUBLIC: never name an unopened week here. Weeks come from useWeeks().
 */
import { finalLabel, type Sprint, sprintSpan } from '~~/shared/mwm/schedule'

export const LINKS = {
  register: '/makewithmakey/register', submit: '/makewithmakey/submit', passport: '/makewithmakey/passport', guide: '/makewithmakey/guide',
  events: '/makewithmakey/events', host: '/makewithmakey/events/request', visit: '/#visit',
} as const

export function landingContent(sprint: Sprint) {
  const deadline = finalLabel(sprint).replace(/(\d) /g, '$1\u00A0')
  return {
    deadline,
    span: sprintSpan(sprint),
    cta: { label: 'Register free', href: LINKS.register },
    submit: { label: 'Submit a build', href: LINKS.submit },
    /** The page's sections, in order. `id` is the anchor people have already shared. */
    index: [
      { id: 'hero', title: 'Make with Makey', note: 'Start here' },
      { id: 'rewards', title: 'Real swag', note: 'One piece per accepted build' },
      { id: 'challenges', title: 'Weekly drops', note: 'A new brief every Monday' },
      { id: 'how', title: 'How it works', note: 'From sign-up to swag' },
      { id: 'where', title: 'Where to build', note: 'At home or at a build day' },
      { id: 'passport', title: 'Maker passport', note: 'A stamp for every week' },
      { id: 'faire', title: 'Maker Faire Kochi', note: '5–6 Feb 2027' },
      { id: 'faq', title: 'Before you ask', note: 'Eight quick answers' },
    ],
    hero: {
      title: 'Make with Makey',
      lead: 'A free four-week build sprint.',
      text: 'A real problem drops every Monday. Build an answer, alone or with a friend. Earn swag and collect it at Maker Faire Kochi.',
    },
    rewards: {
      title: 'Every accepted build earns *real swag.*',
      items: [
        { art: 'sticker', name: 'Sticker', count: '1 build' },
        { art: 'Swag-button', name: 'Button badge', count: '2 builds' },
        { art: 'Swag-pcb', name: 'PCB badge', count: '3 builds' },
        { art: 'Swag-tshirt', name: 'Finisher T\u2011shirt', count: '4 builds' },
      ],
      top: { label: 'For the top projects', text: 'Win a Raspberry Pi\u00A0Pico.', art: 'pico', alt: 'A Raspberry Pi Pico on a breadboard' },
      claim: 'Claimed in person at Maker Faire Kochi in the Make with Makey zone. Under-18s need parent or guardian permission.',
    },
    challenges: {
      title: 'A new problem every Monday.',
      lead: `Each brief stays sealed until its Monday, then stays open till ${deadline}. Start with any week.`,
    },
    how: {
      title: 'How it works',
      lead: 'Four steps, from brief to goody.',
      steps: [
        { title: 'Register', text: 'It’s free, and you do it once. You get a Maker Passport that covers every week. Come alone or bring one teammate.' },
        { title: 'Pick a brief', text: 'A new one opens every Monday. Start with any open one. **Each week’s build can earn you the next goody.**' },
        { title: 'Build it', text: 'Hardware, software or both. Finish it, so someone else can use it. **As you go,** photograph the insides and note what each part cost.' },
        { title: 'Submit the repo', text: 'Put it all in a public GitHub repo and send us the link. **Used AI tools? Say which ones, and what for.**' },
      ],
      repo: {
        name: 'your-name / your-build',
        files: [
          ['README.md', 'how to rebuild it'], ['/software, /hardware', 'code, wiring, 3D files'], ['/media', 'at least 3 photos'],
          ['bom.csv', 'parts and cost in ₹'], ['LICENSE', 'an open licence'], ['+ video link', '60–120 seconds'],
        ] as [string, string][],
      },
      end: {
        title: 'We reply within 48 hours.',
        accepted: 'Accepted? Get a stamp and the next goody: sticker, button badge, PCB badge, T\u2011shirt.',
        top: 'Top projects also win a **Raspberry\u00A0Pi\u00A0Pico.**',
        retry: `Not yet? Resubmit by ${deadline}.`,
        template: { label: 'README template', href: LINKS.guide + '#document' },
      },
    },
    where: {
      title: 'Where can you build?',
      places: [
        { id: 'home', name: 'Home', text: 'Your own table, any day, submitted online. Hardware, software or both.', day: '', link: { label: 'Start at home', href: LINKS.register } },
        { id: 'kochi', name: 'Kochi', sub: 'TinkerSpace Kochi', text: 'Build beside other people. Saturdays planned, dates to be announced.', day: 'Saturday', art: 'TinkerSpace-Kochi', alt: 'The TinkerSpace Kochi building' },
        { id: 'calicut', name: 'Calicut', sub: 'TinkerSpace Calicut', text: 'TinkerSpace, too.', day: 'Saturday', art: 'TinkerSpace-Calicut', alt: 'The tiled-roof TinkerSpace Calicut building', link: { label: 'Find an event', href: LINKS.events } },
        { id: 'town', name: 'Your town?', text: '**Nothing near you? You’re the venue now.** Bring friends, tools and chai.', day: '', link: { label: 'Host an event', href: LINKS.host } },
      ],
    },
    passport: {
      title: 'One passport. Five stamps.',
      cta: { label: 'Get your passport', href: LINKS.register },
      cover: 'Register once and get a numbered **Maker Passport**.',
      data: { number: 'MWM-27-00001', text: 'Your passport shows your maker handle, which a teammate needs to add you. Build solo or as a pair.' },
      /** One line per week, in order; the week's own name comes from useWeeks(). */
      stamps: [
        'The warm-up, and your first stamp.',
        'Submit a build; a reviewer answers within 48\u00A0hours.',
        'Every accepted build gets its week’s stamp.',
        `Start with any open week. Submit by ${deadline}.`,
        'Bring your passport to Maker Faire Kochi, 5–6\u00A0Feb.',
      ],
    },
    faire: {
      when: '5–6 Feb',
      title: 'Then bring it to Kochi.',
      name: 'Maker Faire Kochi 2027. Free entry.',
      place: 'The Grounds @ Chakola Mill, North Kalamassery',
      link: { label: 'Plan your visit', href: LINKS.visit },
      spot: 'Your build here?',
      who: '**Finishers and award winners show their builds here.** Everyone else: come and collect the swag you earned, in the Make with Makey zone.',
      partners: 'Community partners: [TinkerHub](https://tinkerhub.org/), [TinkerSpace](https://tinkerhub.org/tinkerspace), [MakerGram](https://makergram.com/), [Kerala Startup Mission](https://startupmission.kerala.gov.in/) and [Fab Lab Kerala](https://fablabkerala.in/).',
    },
    faq: {
      title: 'Before you ask.',
      guide: 'Rules, checklists and the README template are in the [sprint guide](/makewithmakey/guide). Still stuck? [Email us](mailto:makerfairekochi@gmail.com).',
      items: [
        { q: 'Is it free, and can I join alone?', a: 'Yes to both. Build on your own or with one registered teammate.' },
        { q: 'I’ve never built anything. Can I join?', a: 'Yes. Start with [the warm-up brief](/makewithmakey/challenges/0): something tiny, like a blinking LED or one sensor reading.' },
        { q: 'Do I have to finish all four weeks?', a: `No. Start with any open brief. Each accepted build from Weeks 1 to 4 earns the next goody, and all of them stay open until ${deadline}.` },
        { q: 'Do I need to live in Kochi?', a: 'No. Build and submit from anywhere. Swag is only handed out in person, at Maker Faire Kochi.' },
        { q: 'Can I use AI tools?', a: 'Yes. Name them in your write-up and say what you used them for.' },
        { q: 'How are builds judged?', a: 'On whether it works and meets the brief (25%), whether it’s finished enough for someone else to use (25%), how well it’s documented (20%), how useful it is locally (20%) and creativity (10%). [Judging and awards](/makewithmakey/guide#judging)' },
        { q: 'I’m under 18. Can I enter?', a: 'Yes, with permission from a parent or guardian, both to enter and to claim your swag.' },
        { q: 'Can I write it up in Malayalam?', a: 'Yes. English or Malayalam, whichever you prefer.' },
      ],
    },
    end: {
      till: `Open until ${deadline}.`,
      groups: [
        { title: 'Your build', links: [['Submit a build', LINKS.submit], ['Your passport', LINKS.passport], ['Sprint guide', LINKS.guide]] },
        { title: 'Events', links: [['Find an event', LINKS.events], ['Host an event', LINKS.host], ['Visit the Faire', LINKS.visit]] },
        { title: 'Say hello', links: [['Email', 'mailto:makerfairekochi@gmail.com'], ['Instagram', 'https://instagram.com/makerfairekochi']] },
        { title: 'Maker Faire Kochi', links: [['Main site', '/'], ['Volunteer', '/volunteer'], ['Partner with us', '/interestform']] },
      ] as { title: string, links: [string, string][] }[],
      legal: '© 2027 Maker Faire Kochi. Maker Faire is a registered trademark of [Make Community LLC](https://make.co/). Maker Faire Kochi is independently organized and operated under license from Make Community LLC.',
    },
  }
}
export type LandingContent = ReturnType<typeof landingContent>
export const useLandingContent = () => { const sprint = useMwmSprint(); return computed(() => landingContent(sprint.value)) }
