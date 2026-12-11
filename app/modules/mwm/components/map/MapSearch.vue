<script setup lang="ts">
/**
 * The map's search: an ARIA 1.2 combobox (input + listbox). Typing filters the list (the parent keeps
 * the text in `?q=`); ArrowDown/ArrowUp move through suggestions, Enter picks one (the camera flies
 * there), Escape closes the list, a second Escape clears the text.
 */
import type { SearchOption } from './mapData'

const props = defineProps<{ modelValue: string, options: SearchOption[], placeholder?: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: string], 'pick': [option: SearchOption] }>()

const uid = useId()
const input = ref<HTMLInputElement | null>(null)
const open = ref(false)
const active = ref(-1)
const expanded = computed(() => open.value && props.modelValue.trim().length > 0)

watch(() => props.options, () => {
  active.value = -1
})

function onInput(e: Event) {
  emit('update:modelValue', (e.target as HTMLInputElement).value)
  open.value = true
}
function pick(option: SearchOption | undefined) {
  if (!option) return
  open.value = false
  active.value = -1
  emit('pick', option)
}
function onKey(e: KeyboardEvent) {
  const n = props.options.length
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    if (!open.value) {
      open.value = true
      if (!n) return
    }
    if (!n) return
    const step = e.key === 'ArrowDown' ? 1 : -1
    active.value = active.value < 0 ? (step > 0 ? 0 : n - 1) : (active.value + step + n) % n
    document.getElementById(`${uid}-opt-${active.value}`)?.scrollIntoView({ block: 'nearest' })
  }
  else if (e.key === 'Enter') {
    if (!expanded.value || !n) return
    e.preventDefault()
    pick(props.options[active.value < 0 ? 0 : active.value])
  }
  else if (e.key === 'Escape') {
    if (expanded.value && n) {
      e.preventDefault()
      e.stopPropagation()
      open.value = false
      active.value = -1
    }
    else if (props.modelValue) {
      e.preventDefault()
      e.stopPropagation()
      emit('update:modelValue', '')
    }
  }
}
function clear() {
  emit('update:modelValue', '')
  input.value?.focus()
}
function onBlur(e: FocusEvent) {
  if (!(e.relatedTarget as Element | null)?.closest?.(`#${CSS.escape(uid)}-list`)) open.value = false
}
defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <div class="map-search" :class="{ 'is-open': expanded && options.length }">
    <label :for="`${uid}-input`" class="visually-hidden">Search events, venues and districts</label>
    <svg class="lens" viewBox="0 0 16 16" aria-hidden="true"><circle cx="6.8" cy="6.8" r="4.6" /><path d="M10.2 10.2l4 4" /></svg>
    <input :id="`${uid}-input`" ref="input" type="search" role="combobox" autocomplete="off" spellcheck="false"
      enterkeyhint="search" :placeholder="placeholder ?? 'Search events, venues, districts'"
      :value="modelValue" aria-autocomplete="list" :aria-expanded="expanded && options.length > 0"
      :aria-controls="`${uid}-list`" :aria-activedescendant="expanded && active >= 0 ? `${uid}-opt-${active}` : undefined"
      @input="onInput" @keydown="onKey" @focus="open = true" @blur="onBlur">
    <button v-if="modelValue" type="button" class="clear" aria-label="Clear search" @click="clear">
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
    </button>
    <ul v-show="expanded && options.length" :id="`${uid}-list`" class="options" role="listbox" aria-label="Suggestions">
      <li v-for="(option, i) in options" :id="`${uid}-opt-${i}`" :key="`${option.kind}-${option.id}`" role="option"
        :aria-selected="i === active" :class="{ 'is-active': i === active }" tabindex="-1"
        @pointerdown.prevent @click="pick(option)" @pointermove="active = i">
        <span class="opt-kind" :class="option.kind" aria-hidden="true" />
        <span class="opt-text">
          <span class="opt-label">{{ option.label }}</span>
          <span class="opt-detail">{{ option.detail }}</span>
        </span>
      </li>
    </ul>
    <p v-if="expanded && !options.length" class="none" role="status">No events or districts match.</p>
  </div>
</template>

<style scoped>
.map-search { position: relative; min-width: 0; }
.lens {
  position: absolute;
  left: 0.75rem;
  top: 50%;
  translate: 0 -50%;
  width: 1rem;
  height: 1rem;
  fill: none;
  stroke: var(--pn-ink);
  stroke-width: 1.8;
  pointer-events: none;
}
.map-search > input {
  box-sizing: border-box;
  width: 100%;
  min-height: 2.75rem;
  padding: 0.5rem 2.75rem 0.5rem 2.25rem;
  border: 0.125rem solid var(--pn-ink);
  border-radius: 0;
  background: var(--color-white);
  color: var(--pn-ink);
  font: inherit;
  font-size: 1rem;
  appearance: none;
}
.map-search > input::-webkit-search-cancel-button { appearance: none; }
.map-search > input::placeholder { color: var(--pn-label); opacity: 1; }
.map-search > input:focus-visible { outline: 0.1875rem solid var(--focus-ring); outline-offset: 0.125rem; }
.clear {
  position: absolute;
  right: 0;
  top: 0;
  display: grid;
  place-items: center;
  width: 2.75rem;
  height: 2.75rem;
  padding: 0;
  border: 0;
  background: none;
  color: var(--pn-ink);
  cursor: pointer;
}
.clear svg { width: 0.875rem; height: 0.875rem; fill: none; stroke: currentColor; stroke-width: 2; }
.clear:focus-visible { outline: 0.1875rem solid var(--focus-ring); outline-offset: -0.25rem; }
.options {
  position: absolute;
  z-index: 5;
  top: calc(100% - 0.125rem);
  left: 0;
  right: 0;
  max-height: min(20rem, 50svh);
  overflow-y: auto;
  margin: 0;
  padding: 0;
  list-style: none;
  border: 0.125rem solid var(--pn-ink);
  background: var(--color-white);
  box-shadow: 0.25rem 0.25rem 0 var(--pn-ink);
}
.options li {
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  min-height: 2.75rem;
  padding: 0.55rem 0.75rem;
  border-top: 0.0625rem solid var(--color-hairline);
  cursor: pointer;
}
.options li:first-child { border-top: 0; }
.options li.is-active { background: var(--field-yellow); }
.opt-kind { flex: none; width: 0.625rem; height: 0.625rem; margin-top: 0.3rem; border-radius: 50%; background: var(--field-blue); }
.opt-kind.district { border-radius: 0; background: none; border: 0.125rem solid var(--pn-ink); }
.opt-text { display: grid; gap: 0.1rem; min-width: 0; }
.opt-label { font-weight: 700; overflow-wrap: anywhere; }
.opt-detail { font-size: 0.8125rem; color: var(--pn-label); overflow-wrap: anywhere; }
.none {
  position: absolute;
  z-index: 5;
  top: calc(100% - 0.125rem);
  left: 0;
  right: 0;
  margin: 0;
  padding: 0.65rem 0.75rem;
  border: 0.125rem solid var(--pn-ink);
  background: var(--color-white);
  font-size: 0.875rem;
}
</style>
