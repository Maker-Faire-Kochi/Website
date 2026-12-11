import { REWARDS } from './schedule'
import type { EntryRow } from './types'

type RewardEntry = Pick<EntryRow, 'week' | 'status'>

/** Pass the registered participant's entries, scoped to their confirmed membership. */
export function rewardsFor(entries: readonly RewardEntry[], disqualified = false) {
  const eligible = disqualified ? [] : entries
  const helloMaker = eligible.some((entry) => entry.week === 0)
  const builds = eligible.filter((entry) => entry.week !== 0 && entry.status === 'accepted')
  const stickerWeeks = [...new Set(builds.map((entry) => entry.week))].sort()
  const acceptedBuilds = stickerWeeks.length
  const finisher = acceptedBuilds === 4

  return {
    helloMaker, acceptedBuilds, stickerWeeks, finisher,
    // One reward per accepted challenge round: sticker, button badge, PCB badge, T-shirt.
    rewards: REWARDS.filter((reward) => acceptedBuilds >= reward.builds),
  }
}
