import { useEffect, useMemo, useState } from 'react'
import { isAutomatedBrowser } from '@/app/components/celebration/celebrationSeen'
import { assignTitle, fetchRushUser, type RushUser } from '@/app/utils/api'
import { getSynced, setSynced, subscribeSynced, userStateSettled } from '@/app/utils/userState'
import { answeredAwards, awardsToAsk, readAskedAwards } from './rushTitlePrompt'
import { WearTitleDialog } from './WearTitleDialog'
import { useClearOfDialogs } from './useClearOfDialogs'

const RUSH_TITLES_ASKED_KEY = 'utbt:rushTitlesAsked:v1'
const PROFILE_CHANGED_EVENT = 'refresh-user-profile'

function storedAnswers(): string[] {
  return readAskedAwards(getSynced<unknown>(RUSH_TITLES_ASKED_KEY, []))
}

function useStoredAnswers(): string[] {
  const [asked, setAsked] = useState(storedAnswers)
  useEffect(() => subscribeSynced(RUSH_TITLES_ASKED_KEY, () => setAsked(storedAnswers())), [])
  return asked
}

function useWinner(accessToken: string, userId: string): RushUser | null {
  const [winner, setWinner] = useState<RushUser | null>(null)
  const [reads, setReads] = useState(0)

  useEffect(() => {
    const readAgain = () => {
      setWinner(null)
      setReads((count) => count + 1)
    }
    window.addEventListener(PROFILE_CHANGED_EVENT, readAgain)
    return () => window.removeEventListener(PROFILE_CHANGED_EVENT, readAgain)
  }, [])

  useEffect(() => {
    if (isAutomatedBrowser()) return
    const controller = new AbortController()
    fetchRushUser(accessToken, userId, controller.signal)
      .then(async (found) => {
        await userStateSettled()
        if (!controller.signal.aborted) setWinner(found)
      })
      .catch(() => undefined)
    return () => controller.abort()
  }, [accessToken, userId, reads])

  return winner
}

interface PromptProps {
  accessToken: string
  userId: string
  onWorn: () => void
}

function Prompt({ accessToken, userId, onWorn }: PromptProps) {
  const winner = useWinner(accessToken, userId)
  const asked = useStoredAnswers()
  const awards = useMemo(() => (winner ? awardsToAsk(winner, asked) : []), [winner, asked])
  const clear = useClearOfDialogs(awards.length > 0)
  const [chosenId, setChosenId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const [closedWhileSaving, setClosedWhileSaving] = useState(false)
  const chosen = awards.find((award) => award.id === chosenId) ?? awards[0]

  if (!clear || !chosen || closedWhileSaving) return null

  const answer = () => setSynced(RUSH_TITLES_ASKED_KEY, answeredAwards(storedAnswers(), awards))

  const wear = async () => {
    setSaving(true)
    setFailed(false)
    try {
      await assignTitle(accessToken, chosen.title.id)
      answer()
      window.dispatchEvent(new CustomEvent(PROFILE_CHANGED_EVENT))
      onWorn()
    } catch {
      setFailed(true)
    } finally {
      setSaving(false)
      setClosedWhileSaving(false)
    }
  }

  return (
    <WearTitleDialog
      awards={awards}
      chosen={chosen}
      saving={saving}
      failed={failed}
      onChoose={(award) => setChosenId(award.id)}
      onWear={() => void wear()}
      onClose={saving ? () => setClosedWhileSaving(true) : answer}
    />
  )
}

export function RushTitlePromptHost({
  accessToken,
  userId,
  onWorn,
}: Partial<PromptProps> & Pick<PromptProps, 'onWorn'>) {
  if (!accessToken || !userId) return null
  return <Prompt key={userId} accessToken={accessToken} userId={userId} onWorn={onWorn} />
}
