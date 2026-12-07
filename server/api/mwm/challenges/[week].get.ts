import { WEEKS } from '../../../../shared/mwm/schedule'
import { mwmChallenge } from '../../../utils/mwmChallenge'

export default defineEventHandler(async (event) => {
  await limitMwmRead(event)
  const param = getRouterParam(event, 'week')
  const week = WEEKS.find((item) => String(item.id) === param || item.slug === param)
  if (!week) throw mwmNotFound()

  setResponseHeader(event, 'Cache-Control', 'public, max-age=60')
  return mwmChallenge(week, new Date())
})
