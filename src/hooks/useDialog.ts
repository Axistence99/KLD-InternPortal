import { useCallback, useEffect, useRef, useState } from 'react'

const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  '[href]',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

/**
 * Shared modal behaviour for every dialog in the app: focus moves inside when
 * the dialog appears, Tab cycles within it, Escape closes it, and focus returns
 * to the element that opened it.
 *
 * Returns a *callback* ref rather than an object ref so the effect runs when the
 * dialog element actually mounts. Dialogs here are conditionally rendered, so an
 * object ref would be null during the first effect and focus would never move.
 *
 * Callers must also set role="dialog", aria-modal="true" and aria-labelledby.
 * The close callback is held in a ref so an inline arrow function from the
 * caller cannot re-run the effect on every render.
 */
export function useDialog(onClose: () => void): (node: HTMLDivElement | null) => void {
  const [dialogElement, setDialogElement] = useState<HTMLDivElement | null>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!dialogElement) return

    // Captured here so it is the element that had focus when the dialog opened.
    const trigger = document.activeElement as HTMLElement | null

    // Skip elements that are present in the DOM but not rendered, so focus
    // never lands on a hidden control inside the dialog.
    const getFocusableElements = () => Array.from(
      dialogElement.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
    ).filter(element => element.offsetWidth || element.offsetHeight || element.getClientRects().length)

    getFocusableElements()[0]?.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab') return

      const focusable = getFocusableElements()
      if (!focusable.length) return

      const first = focusable[0]
      const last = focusable[focusable.length - 1]

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      trigger?.focus()
    }
  }, [dialogElement])

  return useCallback((node: HTMLDivElement | null) => setDialogElement(node), [])
}
