import { listChallengeBriefs } from '../../utils/sprintChallenges'

export default defineEventHandler(async (event) => {
  const briefs = await listChallengeBriefs()
  const anyLocked = briefs.some(b => !b.unlocked)
  setResponseHeader(
    event,
    'Cache-Control',
    anyLocked ? 'no-store' : 'public, max-age=60, s-maxage=300',
  )
  return { challenges: briefs }
})
