<script setup lang="ts">
import { ref } from 'vue'
import { DOC_CHECKLIST, LICENCES, README_SKELETON, REPO_LAYOUT } from '~~/shared/mwm/schedule'
import { useMwmConfig } from '../composables/useMwmConfig'

const mwm = useMwmConfig()
const code = ref<HTMLElement | null>(null)
const copyStatus = ref('')

async function copy() {
  try {
    await navigator.clipboard.writeText(README_SKELETON)
    copyStatus.value = 'Copied to the clipboard.'
  } catch {
    // No clipboard (an insecure page, an old browser): select the text instead.
    const el = code.value
    const sel = window.getSelection()
    if (el && sel) {
      const range = document.createRange()
      range.selectNodeContents(el)
      sel.removeAllRanges()
      sel.addRange(range)
    }
    copyStatus.value = 'Could not copy automatically: the text is selected, press Ctrl+C (⌘C on a Mac).'
  }
}
</script>

<template>
  <section id="document" class="field field-ink" aria-labelledby="doc-title">
    <div class="wrap">
      <div class="doc-head">
        <div class="hbox"><h2 id="doc-title" class="display-2 doc-title">Document your build</h2></div>
        <p class="copy doc-lede">
          A build counts when a stranger could rebuild it from your project page: a public GitHub repo
          whose README follows the template. For hardware builds, include the BOM and photos, and explain
          any design files or schematic that do not apply.
        </p>
      </div>

      <div class="doc-grid">
        <table class="mwm-table doc-table">
          <caption class="visually-hidden">The documentation checklist</caption>
          <thead>
            <tr>
              <th scope="col">Section</th>
              <th scope="col">What it needs</th>
              <th scope="col">Required</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="d in DOC_CHECKLIST" :key="d.section">
              <th scope="row">{{ d.section }}</th>
              <td data-label="What it needs">{{ d.needs }}</td>
              <td class="doc-req">{{ 'allowNA' in d ? 'Hardware builds' : 'Required' }}</td>
            </tr>
          </tbody>
        </table>

        <div class="doc-side">
          <div class="readme">
            <div class="readme-bar">
              <span class="label">README.md</span>
              <button type="button" class="key readme-copy" @click="copy">Copy</button>
            </div>
            <pre class="readme-pre"><code ref="code">{{ README_SKELETON }}</code></pre>
            <p class="readme-status" role="status" aria-live="polite">{{ copyStatus }}</p>
          </div>

          <div class="readme">
            <div class="readme-bar"><span class="label">Recommended repo layout</span></div>
            <pre class="readme-pre"><code>{{ REPO_LAYOUT }}</code></pre>
          </div>

          <dl class="licences">
            <div>
              <dt class="label">Code licence</dt>
              <dd>{{ LICENCES.code }}</dd>
            </div>
            <div>
              <dt class="label">Hardware and design files</dt>
              <dd>{{ LICENCES.hardware }}</dd>
            </div>
          </dl>

          <p v-if="mwm.templateUrl || mwm.repoUrl" class="doc-links">
            <a v-if="mwm.templateUrl" :href="mwm.templateUrl" class="key" target="_blank" rel="noopener">Use the template repo</a>
            <a v-if="mwm.repoUrl" :href="mwm.repoUrl" class="key" target="_blank" rel="noopener">The central repo</a>
          </p>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped src="./mwm-table.css"></style>
<style scoped>
.field-ink {
  --mwm-rule: rgba(255, 255, 255, 0.22);
}

.doc-head {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: 1.25rem clamp(2rem, 5vw, 5rem);
  align-items: end;
}

.doc-title {
  color: var(--field-yellow);
}

.doc-lede {
  color: var(--color-white);
}

.doc-grid {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  gap: clamp(2rem, 5vw, 4rem);
  align-items: start;
  margin-top: clamp(2rem, 4vw, 3.5rem);
}

.doc-table thead th {
  color: var(--color-muted-on-dark);
}

.doc-table tbody th {
  color: var(--field-yellow);
}

.doc-req {
  font-size: 0.8125rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--color-red-on-dark);
}

.readme {
  border: 2px solid var(--color-white);
}
.readme + .readme { margin-top: 1rem; }

.readme-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.5rem 0.5rem 0.5rem 1rem;
  border-bottom: 2px solid var(--color-white);
}

.readme-copy {
  min-height: 40px;
  padding: 0.6rem 1rem;
}

.readme-pre {
  margin: 0;
  padding: 1rem;
  background: var(--pn-deep);
  font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
  font-size: 0.875rem;
  line-height: 1.6;
  /* Wrapped, not scrolled: a narrow column never hides the end of a line. */
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.readme-status {
  min-height: 0;
  margin: 0;
  padding: 0 1rem;
  font-size: 0.9375rem;
  line-height: 1.5;
  color: var(--color-muted-on-dark);
}

.readme-status:not(:empty) {
  padding: 0.6rem 1rem;
}

.licences {
  display: grid;
  gap: 1rem;
  margin: 2rem 0 0;
}

.licences dt {
  color: var(--color-muted-on-dark);
}

.licences dd {
  margin: 0.3rem 0 0;
  font-family: var(--font-panel);
  font-size: 1.25rem;
  line-height: 1.3;
  color: var(--field-yellow);
}

.doc-links {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-top: 2rem;
}

@media (max-width: 1000px) {
  .doc-head,
  .doc-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 640px) {
  .doc-req {
    margin-top: 0.4rem;
  }
}
</style>
