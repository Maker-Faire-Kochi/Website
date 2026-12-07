import { enrollAdminUser } from '../../utils/adminOwner'
import { assertSameOrigin } from '../../utils/clerkAuth'

export default defineEventHandler((event) => {
  assertSameOrigin(event)
  return enrollAdminUser(event)
})
