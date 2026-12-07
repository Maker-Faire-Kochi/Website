import { REWARDS } from './schedule'
import type { EntryRow } from './types'

type RewardEntry = Pick<EntryRow, 'week' | 'status' | 'on_time'>
const [starter, hello, sticker, first, pack, finish] = REWARDS

/** Pass the registered participant's entries, scoped to their confirmed membership. */
export function rewardsFor(entries: readonly RewardEntry[], disqualified = false) {
  const eligible = disqualified ? [] : entries
  const helloMaker = eligible.some((entry) => entry.week === 0)
  const builds = eligible.filter((entry) => entry.week !== 0 && entry.status === 'accepted')
  const acceptedBuilds = new Set(builds.map((entry) => entry.week)).size
  const stickerWeeks = [...new Set(builds.filter((entry) => entry.on_time === 1).map((entry) => entry.week))].sort()
  const finisher = acceptedBuilds === 4

  return {
    helloMaker, acceptedBuilds, stickerWeeks, finisher,
    rewards: [
      ...(!disqualified ? [starter] : []),
      ...(helloMaker ? [hello] : []),
      ...stickerWeeks.map((week) => ({ ...sticker, week })),
      ...(acceptedBuilds >= 1 ? [first] : []),
      ...(acceptedBuilds >= 2 ? [pack] : []),
      ...(finisher ? [finish] : []),
    ],
  }
}
