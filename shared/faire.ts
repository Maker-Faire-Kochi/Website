export const SITE_ORIGIN = 'https://makerfaire.in'
export const CONTACT_EMAIL = 'makerfairekochi@gmail.com'
export const INSTAGRAM_URL = 'https://instagram.com/makerfairekochi'

export const ORGANIZERS = [
  { name: 'TinkerHub Foundation', url: 'https://tinkerhub.org/' },
  { name: 'MakerGram', url: 'https://makergram.com/' },
  { name: 'Kerala Startup Mission', alternateName: 'KSUM', url: 'https://startupmission.kerala.gov.in/' },
] as const

export const LICENSOR = { name: 'Make Community LLC', url: 'https://make.co/' } as const

export const EVENT = {
  name: 'Maker Faire Kochi 2027',
  startsAt: '2027-02-05T09:00:00+05:30',
  endsAt: '2027-02-06T18:00:00+05:30',
  rangeStart: { iso: '2027-02-05', label: '5', heroLabel: 'Feb 5' },
  rangeEnd: { iso: '2027-02-06', label: '6 February 2027', heroLabel: '6, 2027' },
  dateLabel: '5–6 February 2027',
  gatesLabel: 'Gates open at 9:00 AM IST',
  place: 'Kochi, Kerala',
  placeLocality: 'Kochi',
  placeRegion: 'Kerala',
  placeCountry: 'IN',
  venueLabel: 'The Grounds @ Chakola Mill',
  streetAddress: 'Metro Pillar 241, NH 544, North Kalamassery',
  postalCode: '683104',
  venueMapUrl: 'https://maps.app.goo.gl/2oxa6AnE5HrnsaJ17',
  latitude: 10.0628568,
  longitude: 76.3234651,
  admissionLabel: 'Free entry',
  registerUrl: 'https://events.makerfaire.in/makerfaire/g/maker-faire-kochi-2027',
  description: 'Kerala’s first licensed Maker Faire features maker exhibits, hands-on workshops and live demonstrations.',
} as const

export const EVENT_START = new Date(EVENT.startsAt)
export const EVENT_END = new Date(EVENT.endsAt)

export const FAIRE_SOCIAL_IMAGE = '/img/social/maker-faire-kochi.jpg'
export const SPRINT_SOCIAL_IMAGE = '/img/social/make-with-makey-sprint.jpg'
