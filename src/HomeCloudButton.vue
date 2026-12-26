<script setup lang="ts">
import { computed } from 'vue';
import { cloudView } from './cloud-view-state.ts';

const signedIn = computed(() => cloudView.loginHidden);
</script>

<template>
  <button class="medal-chip cloud-chip" :class="{ 'cloud-chip-account': signedIn }" id="cloud-open" data-open-history="cloud" :title="signedIn ? cloudView.name : undefined">
    <img v-if="signedIn && cloudView.avatarUrl && !cloudView.avatarFailed" class="cloud-avatar" alt="" referrerpolicy="no-referrer" :src="cloudView.avatarUrl" @error="cloudView.avatarFailed = true" />
    <span v-else-if="signedIn" class="cloud-avatar-fallback" aria-hidden="true">G</span>
    <!-- Stays in the accessible name when the avatar replaces the visible label. -->
    <span :class="{ 'lobby-visually-hidden': signedIn }" data-i18n="cloud.title">Cloud save</span>
  </button>
</template>
