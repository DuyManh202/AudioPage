/**
 * Bidirectional scroll-triggered reveal directive (`v-reveal`).
 * - Vuốt xuống: phần tử từ bên dưới trồi mượt lên (.reveal-from-bottom)
 * - Vuốt lên: phần tử từ phía trên lướt nhẹ xuống (.reveal-from-top)
 * Uses a single shared IntersectionObserver (zero synchronous layout reads / zero forced reflow).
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
        const el = entry.target

        if (entry.isIntersecting) {
          el.classList.add('is-revealed')
        } else if (entry.intersectionRatio === 0) {
          // Đặt lại hướng trượt tương ứng vị trí rời khung nhìn (trên hay dưới)
          el.classList.remove('is-revealed')
          if (entry.boundingClientRect.top < 0) {
            el.classList.remove('reveal-from-bottom')
            el.classList.add('reveal-from-top')
          } else {
            el.classList.remove('reveal-from-top')
            el.classList.add('reveal-from-bottom')
          }
        }
      }
    },
    {
      threshold: 0.04,
      rootMargin: '20px 0px -24px 0px'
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
      el.style.setProperty('--reveal-delay', `${Math.min(delay, 260)}ms`)
    }
    el.classList.add('reveal-item', 'reveal-from-bottom')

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
