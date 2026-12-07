import { onScopeDispose } from 'vue'
import { mwmSignal } from '~/three/core/signal'

let typingTimer: ReturnType<typeof setTimeout> | undefined

function clearTyping() {
  clearTimeout(typingTimer)
  typingTimer = undefined
}

export function setMwmMood(mood: typeof mwmSignal.mood) {
  if (import.meta.server) return
  clearTyping()
  mwmSignal.mood = mood
  mwmSignal.version++
}

export function useMwmMood() {
  onScopeDispose(clearTyping)
  return () => {
    clearTyping()
    typingTimer = setTimeout(() => setMwmMood('typing'), 600)
  }
}
