import { useEffect, useState } from 'react'
import { scrollLockCount, subscribeScrollLock } from '@/app/components/ui/scrollLock'

export const OWN_DIALOG = 'data-rush-title-prompt'

const QUIET_MS = 1500

const DIALOGS = '[data-modal-backdrop], .modal-overlay, [role="dialog"], [aria-modal="true"]'

function otherDialogOpen(): boolean {
  const own = document.querySelector(`[${OWN_DIALOG}]`)?.closest('[data-modal-backdrop]')
  const ownLocks = own ? 1 : 0
  return scrollLockCount() > ownLocks || [...document.querySelectorAll(DIALOGS)].some((dialog) => dialog !== own)
}

export function useClearOfDialogs(watching: boolean): boolean {
  const [clear, setClear] = useState(false)

  useEffect(() => {
    if (!watching) return
    let blocked: boolean | null = null
    let quiet: number | undefined

    const check = () => {
      const open = otherDialogOpen()
      if (open === blocked) return
      blocked = open
      window.clearTimeout(quiet)
      if (open) setClear(false)
      else quiet = window.setTimeout(() => setClear(true), QUIET_MS)
    }

    const observer = new MutationObserver(check)
    observer.observe(document.body, { childList: true, subtree: true })
    const unsubscribe = subscribeScrollLock(check)
    check()
    return () => {
      observer.disconnect()
      unsubscribe()
      window.clearTimeout(quiet)
      setClear(false)
    }
  }, [watching])

  return watching && clear
}
