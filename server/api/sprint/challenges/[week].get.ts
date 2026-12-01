import { getChallengeBrief } from '../../../utils/sprintChallenges'

export default defineEventHandler(async (event) => {
  const rawWeek = getRouterParam(event, 'week')
  const week = Number(rawWeek)
  if (!Number.isInteger(week) || week < 0 || week > 4) {
    throw createError({ statusCode: 404, statusMessage: 'Challenge not found' })
  }

  const brief = await getChallengeBrief(week)
  if (!brief) {
    throw createError({ statusCode: 404, statusMessage: 'Challenge not found' })
  }

  setResponseHeader(
    event,
    'Cache-Control',
    brief.unlocked ? 'public, max-age=60, s-maxage=300' : 'no-store',
  )

  return brief
})
