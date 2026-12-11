/**
 * The visible FAQs as plain text, for FAQPage JSON-LD and llms.txt. The questions must stay word for word
 * what `app/components/home/VisitFaq.vue` and the landing's Sprint FAQ (`MwmPage.vue`) show:
 * `npm run test:seo` checks every question appears in its component.
 */
import { EVENT, SITE_ORIGIN } from '../faire'
import { FINAL_LABEL } from '../mwm/schedule'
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

export const SPRINT_FAQ: readonly Faq[] = [
  {
    q: 'Is Make with Makey free, and can I join on my own?',
    a: 'Yes. Register for free and build on your own or with one registered teammate.',
  },
  {
    q: 'When are submissions due?',
    a: `The final submission deadline is ${FINAL_LABEL}. The sprint guide lists the submission and documentation requirements.`,
  },
  {
    q: 'How does the sprint connect to Maker Faire Kochi?',
    a: `Selected builds will be showcased at Maker Faire Kochi on ${EVENT.dateLabel}.`,
  },
]
