const PARTS = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' })

/**
 * A passport stamp's date, "21 DEC 26", in IST. Built from parts, because workerd and browsers
 * disagree on a 2-digit year ("’26" vs "26"), which broke hydration.
 */
export function stampDate(d: Date): string {
  const get = (type: string) => PARTS.formatToParts(d).find((p) => p.type === type)?.value ?? ''
  return `${get('day')} ${get('month').slice(0, 3).toUpperCase()} ${get('year').slice(-2)}`
}
