export function isMwmPath(path: string): boolean {
  return /^\/makewithmakey(?:\/|$)/i.test(path)
}

/** The landing: its stylesheet and script own the whole document, so it is never entered or left without a full load. */
export function isMwmLanding(path: string): boolean {
  return /^\/makewithmakey\/?$/i.test(path)
}
