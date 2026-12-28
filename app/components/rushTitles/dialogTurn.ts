import { scrollLockCount, subscribeScrollLock } from '@/app/components/ui/scrollLock'

export const OWN_DIALOG = 'data-rush-title-prompt'

const QUIET_MS = 1500

const DIALOGS = '[data-modal-backdrop], .modal-overlay, [role="dialog"], [aria-modal="true"]'

const holdListeners = new Set<() => void>()
let holds = 0

function changeHolds(by: number) {
  holds += by
  holdListeners.forEach((listener) => listener())
}

export function holdTitlePrompt(): () => void {
  let held = true
  changeHolds(1)
  return () => {
    if (!held) return
    held = false
    changeHolds(-1)
  }
}

function dialogBesidesPromptOpen(): boolean {
  const own = document.querySelector(`[${OWN_DIALOG}]`)?.closest('[data-modal-backdrop]')
  const ownLocks = own ? 1 : 0
  return scrollLockCount() > ownLocks || [...document.querySelectorAll(DIALOGS)].some((dialog) => dialog !== own)
}

function watchTurn(isBlocked: () => boolean, onTurn: (clear: boolean) => void): () => void {
  let blocked: boolean | null = null
  let quiet: number | undefined

  const check = () => {
    const now = isBlocked()
    if (now === blocked) return
    blocked = now
    window.clearTimeout(quiet)
    if (now) onTurn(false)
    else quiet = window.setTimeout(() => onTurn(true), QUIET_MS)
  }

  const observer = new MutationObserver(check)
  observer.observe(document.body, { childList: true, subtree: true })
  const unsubscribe = subscribeScrollLock(check)
  holdListeners.add(check)
  check()
  return () => {
    observer.disconnect()
    unsubscribe()
    holdListeners.delete(check)
    window.clearTimeout(quiet)
  }
}

export function watchPromptTurn(onTurn: (clear: boolean) => void): () => void {
  return watchTurn(() => holds > 0 || dialogBesidesPromptOpen(), onTurn)
}

export function celebrationTurn(signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return
    const stop = watchTurn(dialogBesidesPromptOpen, (clear) => {
      if (!clear) return
      stop()
      resolve()
    })
    signal.addEventListener('abort', stop, { once: true })
  })
}
