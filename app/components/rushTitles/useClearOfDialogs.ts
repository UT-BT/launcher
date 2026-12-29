import { useEffect, useState } from 'react'
import { watchPromptTurn } from './dialogTurn'

export function useClearOfDialogs(watching: boolean): boolean {
  const [clear, setClear] = useState(false)

  useEffect(() => {
    if (!watching) return
    const stop = watchPromptTurn(setClear)
    return () => {
      stop()
      setClear(false)
    }
  }, [watching])

  return watching && clear
}
