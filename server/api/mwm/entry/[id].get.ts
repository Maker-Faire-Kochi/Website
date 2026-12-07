import { publicEntry } from '../../../../shared/mwm/publish'

export default defineEventHandler(async (event) => {
  await limitMwmRead(event)
  const id = getRouterParam(event, 'id')
  if (!validMwmId(id)) throw mwmNotFound()

  const [group] = await loadMwmEntries(useD1(event), { entryId: id })
  const entry = group && publicEntry(group.entry, group.members)
  if (!entry) throw mwmNotFound()
  setResponseHeader(event, 'Cache-Control', 'public, max-age=60')
  return entry
})
