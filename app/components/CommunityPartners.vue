<script setup lang="ts">
/**
 * The owner-confirmed community partners (shared/partners.ts) as one plain sentence of links.
 * No logos until the owner supplies them with permission. Inherits its ground's ink colour.
 */
import { COMMUNITY_PARTNERS } from '~~/shared/partners'

const last = COMMUNITY_PARTNERS.length - 1
const sep = (i: number) => (i === last ? '' : i === last - 1 ? ' and ' : ', ')
</script>

<template>
  <p class="community-partners">
    <strong>Community partners.</strong>
    Built with Kerala’s maker community:
    <template v-for="(partner, i) in COMMUNITY_PARTNERS" :key="partner.name"><a :href="partner.url" rel="noopener">{{ partner.name }}</a>{{ sep(i) }}</template>.
  </p>
</template>

<style scoped>
.community-partners {
  margin: 0;
  padding-top: 1rem;
  border-top: 1px solid currentColor;
  line-height: 1.55;
}

.community-partners strong { color: var(--field-blue); }
.community-partners a { text-underline-offset: 0.18em; }
</style>
