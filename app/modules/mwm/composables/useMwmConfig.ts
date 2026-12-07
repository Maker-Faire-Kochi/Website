/** The sprint's links and switches. Read defensively: every field may be missing. */
export interface MwmConfig {
  repoUrl: string
  templateUrl: string
  chatUrl: string
  uploads: boolean
}

export function useMwmConfig(): MwmConfig {
  const mwm = (useRuntimeConfig().public as { mwm?: Partial<MwmConfig> }).mwm ?? {}
  const str = (v: unknown) => (typeof v === 'string' ? v.trim().replace(/\/+$/, '') : '')
  return {
    repoUrl: str(mwm.repoUrl),
    templateUrl: str(mwm.templateUrl),
    chatUrl: str(mwm.chatUrl),
    uploads: mwm.uploads === true || (mwm.uploads as unknown) === 'true',
  }
}
