/**
 * The visible FAQs as plain text, for FAQPage JSON-LD and llms.txt. The questions must stay word for word
 * what `app/components/home/VisitFaq.vue` and the sprint landing (`MwmLanding.vue`) show:
 * `npm run test:seo` checks every question appears in its component.
 */
import { EVENT, SITE_ORIGIN } from '../faire'
import { finalLabel, type Sprint } from '../mwm/schedule'
import type { Faq } from './jsonld'

export const FAIRE_FAQ: readonly Faq[] = [
  {
    q: 'When and where is Maker Faire Kochi 2027?',
    a: `${EVENT.rangeStart.label}–${EVENT.rangeEnd.label} at ${EVENT.venueLabel}, North Kalamassery, ${EVENT.place}. ${EVENT.gatesLabel}.`,
  },
  { q: 'Is Maker Faire Kochi free?', a: 'Yes, admission to Maker Faire Kochi is free.' },
  {
    q: 'What can I see and do at the Faire?',
    a: 'Explore maker exhibits, try hands-on workshops and watch live demonstrations in robotics, electronics, craft and more.',
  },
  {
    q: 'How can I take part?',
    a: `Share your interest in exhibiting, running a workshop, volunteering or partnering at ${SITE_ORIGIN}/interestform. You can also enter Make with Makey, the free online build sprint before the Faire.`,
  },
]

export const sprintFaq = (sprint: Sprint): readonly Faq[] => [
  { q: 'Is it free, and can I join alone?', a: 'Yes to both. Build on your own or with one registered teammate.' },
  {
    q: 'I’ve never built anything. Can I join?',
    a: 'Yes. Start with the warm-up brief: something tiny, like a blinking LED or one sensor reading.',
  },
  {
    q: 'Do I have to finish all four weeks?',
    a: `No. Start with any open brief. Each accepted build from Weeks 1 to 4 earns the next goody, and all of them stay open until ${finalLabel(sprint)}.`,
  },
  {
    q: 'Do I need to live in Kochi?',
    a: `No. Build and submit from anywhere. Swag is only handed out in person, at Maker Faire Kochi on ${EVENT.dateLabel}.`,
  },
  { q: 'Can I use AI tools?', a: 'Yes. Name them in your write-up and say what you used them for.' },
  {
    q: 'How are builds judged?',
    a: 'On whether it works and meets the brief (25%), whether it’s finished enough for someone else to use (25%), how well it’s documented (20%), how useful it is locally (20%) and creativity (10%).',
  },
  {
    q: 'I’m under 18. Can I enter?',
    a: 'Yes, with permission from a parent or guardian, both to enter and to claim your swag.',
  },
  { q: 'Can I write it up in Malayalam?', a: 'Yes. English or Malayalam, whichever you prefer.' },
]
