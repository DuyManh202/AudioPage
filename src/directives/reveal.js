/**
 * Scroll-triggered reveal directive (`v-reveal`).
 * Uses a single shared IntersectionObserver with ZERO synchronous layout reads
 * (no getBoundingClientRect) to eliminate forced reflows during initial mount.
 */
let sharedObserver = null

function getObserver() {
  if (sharedObserver || typeof IntersectionObserver === 'undefined') {
    return sharedObserver
  }
  sharedObserver = new IntersectionObserver(
    (entries) => {
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i]
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed')
          sharedObserver.unobserve(entry.target)
        }
      }
    },
    {
      threshold: 0.02,
      rootMargin: '120px 0px'
    }
  )
  return sharedObserver
}

const prefersReducedMotion =
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

export const vReveal = {
  mounted(el, binding) {
    const delay = Number(binding.value) || 0
    if (delay > 0) {
      el.style.setProperty('--reveal-delay', `${delay}ms`)
    }
    el.classList.add('reveal-item')

    if (prefersReducedMotion || typeof IntersectionObserver === 'undefined') {
      el.classList.add('is-revealed')
      return
    }

    const observer = getObserver()
    if (observer) {
      observer.observe(el)
    } else {
      el.classList.add('is-revealed')
    }
  },
  unmounted(el) {
    if (sharedObserver) {
      sharedObserver.unobserve(el)
    }
  }
}
