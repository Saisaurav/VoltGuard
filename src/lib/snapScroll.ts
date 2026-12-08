/**
 * Section-by-section wheel snapping for the public inner pages (the home page has its own copy of
 * this logic in its legacy script). One wheel gesture moves one section; sections taller than the
 * viewport scroll normally until their edge, and every handler is removed again on cleanup.
 */
const SECTION_SELECTOR = '.feature-section, .page-head, .sec, .site-footer'
const HEADER_OFFSET = 76 // matches scroll-padding-top in the page stylesheets
const DURATION = 320

type Section = { el: HTMLElement; top: number; max: number; tall: boolean }

function canScrollInside(start: Element | null, deltaY: number, stop: HTMLElement) {
  for (let el: Element | null = start; el && el !== stop && el !== document.body; el = el.parentElement) {
    if (!(el instanceof HTMLElement)) continue
    const overflowY = getComputedStyle(el).overflowY
    if ((overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1) {
      const atTop = el.scrollTop <= 0
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1
      if ((deltaY < 0 && !atTop) || (deltaY > 0 && !atBottom)) return true
    }
  }
  return false
}

export function enableSnapScroll(container: HTMLElement): () => void {
  if (typeof window === 'undefined' || matchMedia('(pointer: coarse)').matches) return () => {}

  const root = document.documentElement
  const previousSnap = root.style.scrollSnapType
  root.style.scrollSnapType = 'y proximity' // the wheel handler does the snapping; CSS only assists keyboard/touch

  let busy = false
  let lastWheel = 0
  let frame = 0
  let failsafe = 0

  const sections = (): Section[] => {
    const maxScroll = Math.max(0, root.scrollHeight - innerHeight)
    const nodes = [...container.querySelectorAll<HTMLElement>(SECTION_SELECTOR), ...document.querySelectorAll<HTMLElement>('.app-public-footer')]
    return nodes
      .filter((el, i) => nodes.indexOf(el) === i && el.offsetHeight > 0)
      .map((el) => {
        const rect = el.getBoundingClientRect()
        const absTop = rect.top + scrollY
        const top = Math.min(maxScroll, Math.max(0, absTop - HEADER_OFFSET))
        const max = Math.min(maxScroll, Math.max(top, absTop + rect.height - innerHeight))
        return { el, top, max, tall: max > top + 2 }
      })
      .sort((a, b) => a.top - b.top)
  }

  const animateTo = (target: number) => {
    const start = scrollY
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    root.style.scrollBehavior = 'auto'
    const done = () => {
      cancelAnimationFrame(frame)
      clearTimeout(failsafe)
      scrollTo(0, target)
      root.style.removeProperty('scroll-behavior')
      busy = false
    }
    if (reduced || Math.abs(target - start) < 1) return done()
    busy = true
    const began = performance.now()
    const step = (now: number) => {
      const p = Math.min(1, (now - began) / DURATION)
      scrollTo(0, start + (target - start) * (1 - Math.pow(1 - p, 3)))
      if (p < 1) frame = requestAnimationFrame(step)
      else done()
    }
    frame = requestAnimationFrame(step)
    failsafe = window.setTimeout(done, DURATION + 200)
  }

  const onWheel = (event: WheelEvent) => {
    if (!event.deltaY || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return
    const now = performance.now()
    const quietFor = now - lastWheel
    lastWheel = now
    if (canScrollInside(event.target as Element, event.deltaY, root)) return
    if (busy || quietFor < 140) {
      event.preventDefault() // swallow the rest of the gesture / trackpad momentum
      return
    }
    const list = sections()
    if (!list.length) return
    const y = scrollY
    const dir = event.deltaY > 0 ? 1 : -1
    let index = 0
    list.forEach((s, i) => { if (s.top <= y + 2) index = i })
    const current = list[index]!

    if (current.tall) {
      const next = Math.max(current.top, Math.min(current.max, y + event.deltaY))
      if (Math.abs(next - y) > 2 && !(dir > 0 && y >= current.max - 2) && !(dir < 0 && y <= current.top + 2)) {
        event.preventDefault()
        scrollTo({ top: next, behavior: 'instant' as ScrollBehavior })
        return
      }
    }
    const target = list[index + dir]
    if (!target) return // top or bottom of the page: let the browser handle it
    event.preventDefault()
    animateTo(dir < 0 && target.tall ? target.max : target.top)
  }

  document.addEventListener('wheel', onWheel, { passive: false })
  return () => {
    document.removeEventListener('wheel', onWheel)
    cancelAnimationFrame(frame)
    clearTimeout(failsafe)
    root.style.scrollSnapType = previousSnap
    root.style.removeProperty('scroll-behavior')
  }
}
