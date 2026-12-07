export function isMwmPath(path: string): boolean {
  return /^\/makewithmakey(?:\/|$)/i.test(path)
}
