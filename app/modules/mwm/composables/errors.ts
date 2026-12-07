type MwmError = {
  statusCode?: number
  status?: number
  data?: { statusMessage?: string, data?: { errors?: string[], unknown?: string[], ineligible?: string[] } }
}

export function errorStatus(e: unknown): number | undefined {
  const error = e as MwmError | null
  return error?.statusCode ?? error?.status
}

/** An h3 error from $fetch, as the list the form shows. */
export function errorList(e: unknown, fallback = 'Something went wrong. Try again.'): string[] {
  const error = (e as MwmError | null)?.data
  const status = errorStatus(e)
  if (status === 429) return ['Too many tries in a short time. Wait a few minutes and try again.']
  if (status === 400 && error?.data?.errors?.length) return error.data.errors
  if (status === 400 && error?.statusMessage === 'Invalid invite handles') {
    const { unknown, ineligible } = error.data ?? {}
    return [
      ...(unknown?.length ? [`Unknown passport handles: ${unknown.join(', ')}`] : []),
      ...(ineligible?.length ? [`These makers cannot join: ${ineligible.join(', ')}`] : []),
    ]
  }
  if (status && [400, 401, 403, 404, 409, 503].includes(status) && error?.statusMessage) return [error.statusMessage]
  return [fallback]
}
