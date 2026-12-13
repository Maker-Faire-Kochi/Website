/**
 * The data page's machine-readable zone, laid out like a real ICAO 9303 TD3
 * passport (two lines of 44) with real 7-3-1 check digits, so it reads right to
 * anyone who knows passports. Decorative: always aria-hidden.
 *
 * Fiction on purpose: issuing state and nationality are "MWM", the birth-date
 * field carries the issue date (we never ask for a birth date), and the
 * optional field carries the maker's handle.
 */

const VALUE = (c: string) => c === '<' ? 0 : /\d/.test(c) ? Number(c) : c.charCodeAt(0) - 55 // A=10 … Z=35

/** ICAO 9303 check digit: weights 7, 3, 1 repeating, sum mod 10. */
export function checkDigit(field: string): string {
  let sum = 0
  for (let i = 0; i < field.length; i++) sum += VALUE(field[i]!) * [7, 3, 1][i % 3]!
  return String(sum % 10)
}

const clean = (text: string) => text.normalize('NFKD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '<').replace(/^<+|<+$/g, '')
const fit = (text: string, n: number) => text.padEnd(n, '<').slice(0, n)
const yymmdd = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(+d) ? '<<<<<<' : d.toISOString().slice(2, 10).replaceAll('-', '')
}

export function mrzLines({ name, passportNumber, handle, issued, expires }: {
  name: string, passportNumber: string, handle: string, issued?: string | null, expires: string
}): [string, string] {
  // Surname is the last word, the rest are given names: "ANJALI MENON" -> MENON<<ANJALI.
  const words = clean(name).split('<').filter(Boolean)
  const names = words.length > 1 ? `${words.at(-1)}<<${words.slice(0, -1).join('<')}` : words[0] ?? ''
  const line1 = fit(`P<MWM${names}`, 44)

  const digits = passportNumber.replace(/\D/g, '')
  const doc = fit(`MW${digits}`, 9)
  const born = issued ? yymmdd(issued) : '<<<<<<'
  const until = yymmdd(expires)
  const personal = fit(clean(handle).replaceAll('<', ''), 14)
  const composite = doc + checkDigit(doc) + born + checkDigit(born) + until + checkDigit(until) + personal + checkDigit(personal)
  const line2 = `${doc}${checkDigit(doc)}MWM${born}${checkDigit(born)}<${until}${checkDigit(until)}${personal}${checkDigit(personal)}${checkDigit(composite)}`
  return [line1, line2]
}
