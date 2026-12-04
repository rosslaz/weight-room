// Keeps the bottom menu bar where it belongs on phones.
//
// iPhone Safari draws bars pinned to the bottom of the screen against the page's layout, not what's
// visible. While the keyboard is up they float wherever the page has scrolled to, and after the keyboard
// closes (or the page suddenly gets shorter, e.g. a station folds up while you're scrolled near the
// bottom) the bar can stay drawn too high until the next scroll. So:
//   - while a typing box has focus on a touch screen, <html> gets .keyboard-open and the CSS hides the bar
//     (native apps do the same; nobody switches tabs mid-number);
//   - when the keyboard goes away or the page shrinks, re-apply the scroll position so Safari redraws it.

const TEXT_FIELD = 'input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]), textarea, select'

const isTextField = (el: EventTarget | Element | null): boolean => el instanceof Element && el.matches(TEXT_FIELD)

/** Re-apply the scroll position (clamped to the page), which makes Safari redraw pinned bars in place. */
function settle(): void {
  const root = document.documentElement
  const max = Math.max(0, root.scrollHeight - window.innerHeight)
  window.scrollTo(window.scrollX, Math.min(window.scrollY, max))
}

export function keepBottomBarInPlace(): void {
  const root = document.documentElement
  let closing: number | undefined

  document.addEventListener('focusin', (e) => {
    if (!isTextField(e.target)) return
    window.clearTimeout(closing)
    root.classList.add('keyboard-open')
  })

  document.addEventListener('focusout', () => {
    window.clearTimeout(closing)
    // Moving from the weight box to the reps box keeps the keyboard up: only act once no box has focus.
    closing = window.setTimeout(() => {
      if (isTextField(document.activeElement)) return
      root.classList.remove('keyboard-open')
      settle()
    }, 120)
  })

  // The keyboard finishing its slide down (also fires on rotation). Skip while pinch-zoomed.
  const vv = window.visualViewport
  vv?.addEventListener('resize', () => {
    if (!root.classList.contains('keyboard-open') && vv.scale <= 1.01) settle()
  })

  // The page getting shorter (a station closing, a list filtering down).
  if ('ResizeObserver' in window) {
    let lastHeight = 0
    new ResizeObserver(() => {
      const h = root.scrollHeight
      if (h < lastHeight) settle()
      lastHeight = h
    }).observe(document.body)
  }
}
