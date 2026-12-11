import { WEEKS } from './mwm/schedule'

export const SPRINT_PATH = '/makewithmakey'

export const SITEMAP_PATHS = [
  '/',
  '/interestform',
  '/volunteer',
  '/media-pack',
  SPRINT_PATH,
  `${SPRINT_PATH}/guide`,
  `${SPRINT_PATH}/host`,
  `${SPRINT_PATH}/events`,
  `${SPRINT_PATH}/events/map`,
  `${SPRINT_PATH}/events/request`,
  `${SPRINT_PATH}/register`,
  `${SPRINT_PATH}/submit`,
  ...WEEKS.map(({ id }) => `${SPRINT_PATH}/challenges/${id}`),
]
