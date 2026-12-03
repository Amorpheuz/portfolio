/**
 * Makes every link in development a full page load, as it is in production.
 *
 * A production page carries no router, so following a link loads the next document and
 * the Page script runs again on it. Development keeps Vue for hot reloading, and Vue
 * brings the router, which would swap pages in place: the Page script would be left
 * bound to the page it ran on, and the colour-mode module's own client state would undo
 * a choice the Page script made. Sending each navigation to the browser instead keeps
 * the page a developer sees the page a visitor gets.
 *
 * Production never runs this, since it ships no client bundle to run it in.
 */
export default defineNuxtPlugin(() => {
  if (!import.meta.dev) {
    return
  }

  useRouter().beforeEach((to, from) => {
    if (from.matched.length > 0 && to.path !== from.path) {
      window.location.assign(to.fullPath)

      return false
    }
  })
})
