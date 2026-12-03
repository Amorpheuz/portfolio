<script setup lang="ts">
const { data: records } = await usePortfolioData()

const site = getPortfolioRecord(records.value, 'site')
const navigation = getPortfolioRecord(records.value, 'navigation')
const socials = getPortfolioRecord(records.value, 'socials')
const publishedResume = getPortfolioRecord(records.value, 'published-resume')

// Only a production build invites crawlers. A preview build withholds every route it
// renders, and the delivery contract withholds every workers.dev response besides.
useSeoMeta({ robots: useRuntimeConfig().public.robots })

useHead({
  htmlAttrs: { lang: site.language },
  meta: [{ name: 'viewport', content: 'width=device-width, initial-scale=1' }],
  link: [
    { rel: 'icon', href: '/favicon.ico', sizes: 'any' },
    { rel: 'icon', type: 'image/png', href: '/images/favicon-32x32.png', sizes: '32x32' }
  ]
})
</script>

<template>
  <UApp>
    <NuxtRouteAnnouncer />
    <PortfolioShell
      :site="site"
      :navigation="navigation"
      :socials="socials"
      :published-resume="publishedResume"
    >
      <NuxtPage />
    </PortfolioShell>
  </UApp>
</template>
