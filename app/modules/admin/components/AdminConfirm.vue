<script setup lang="ts">
const dialog = ref<HTMLDialogElement | null>(null)
const title = ref('')
const message = ref('')
const id = useId()
const { state: motion } = useMotion()
const entering = ref(false)
watch(motion, value => { if (value !== 'running') entering.value = false })
let resolve: ((confirmed: boolean) => void) | undefined

function complete(confirmed: boolean) {
  entering.value = false
  const finish = resolve
  resolve = undefined
  finish?.(confirmed)
}

function ask(action: string, description: string): Promise<boolean> {
  const element = dialog.value
  if (!element || resolve) return Promise.resolve(false)
  title.value = action
  message.value = description
  element.returnValue = ''
  return new Promise<boolean>(finish => {
    resolve = finish
    void nextTick(() => {
      if (resolve === finish && element.isConnected) {
        entering.value = motion.value === 'running'
        element.showModal()
      }
    })
  })
}

defineExpose({ ask })
onBeforeUnmount(() => complete(false))
</script>

<template>
  <dialog ref="dialog" class="admin-confirm" :class="{ 'admin-dialog-entering': entering }"
    :aria-labelledby="`${id}-title`" :aria-describedby="`${id}-description`"
    @animationend.self="!$event.pseudoElement && (entering = false)" @close="complete(dialog?.returnValue === 'confirm')">
    <h2 :id="`${id}-title`">{{ title }}</h2>
    <p :id="`${id}-description`">{{ message }}</p>
    <form method="dialog" class="admin-actions">
      <button class="key" value="cancel" autofocus>Cancel</button>
      <button class="key key-red" value="confirm">{{ title }}</button>
    </form>
  </dialog>
</template>

<style scoped>
.admin-confirm {
  width: min(28rem, calc(100% - 2rem));
  max-height: calc(100% - 2rem);
  padding: 1.25rem;
  border: 2px solid var(--pn-ink);
  background: var(--pn-enamel);
  color: var(--pn-ink);
  overflow-wrap: anywhere;
}
.admin-confirm h2 { font: 650 1.25rem / 1.3 var(--font-readout); }
.admin-confirm p { margin-block: 0.625rem 1rem; }
.admin-confirm::backdrop { background: rgb(0 0 0 / 52%); }
</style>
