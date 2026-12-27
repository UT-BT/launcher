import { Modal } from '@/app/components/ui/modal'
import { Button } from '@/app/components/ui/button'
import { useTheme } from '@/app/theme/ThemeProvider'
import { isLightTheme } from '@/app/theme/themes'
import { getTitleTextStyle } from '@/app/utils/titleStyles'
import { cn } from '@/lib/utils'
import type { PromptAward } from './rushTitlePrompt'
import { OWN_DIALOG } from './useClearOfDialogs'

interface WearTitleDialogProps {
  awards: PromptAward[]
  chosen: PromptAward
  saving: boolean
  failed: boolean
  onChoose: (award: PromptAward) => void
  onWear: () => void
  onClose: () => void
}

function AwardText({ award }: { award: PromptAward }) {
  const { themeId } = useTheme()
  return (
    <span className="min-w-0 flex-1">
      <span className="block text-base leading-6" style={getTitleTextStyle(award.title, isLightTheme(themeId))}>
        {award.title.name}
      </span>
      <span className="block text-sm text-muted-foreground tabular-nums">
        {[award.period, award.result].filter(Boolean).join(' · ')}
      </span>
    </span>
  )
}

function AwardChoice({
  awards,
  chosen,
  saving,
  onChoose,
}: Pick<WearTitleDialogProps, 'awards' | 'chosen' | 'saving' | 'onChoose'>) {
  return (
    <div role="radiogroup" aria-label="Title to wear" className="space-y-2">
      {awards.map((award) => {
        const checked = award.id === chosen.id
        return (
          <label
            key={award.id}
            className={cn(
              'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 transition-colors',
              checked ? 'border-accent-500/50 bg-accent-500/10' : 'border-hairline/10 hover:bg-hairline/5'
            )}
          >
            <input
              type="radio"
              name="rush-title"
              value={award.id}
              checked={checked}
              disabled={saving}
              onChange={() => onChoose(award)}
              className="size-4 shrink-0 accent-accent-500"
            />
            <AwardText award={award} />
          </label>
        )
      })}
    </div>
  )
}

export function WearTitleDialog({ awards, chosen, saving, failed, onChoose, onWear, onClose }: WearTitleDialogProps) {
  const several = awards.length > 1

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={several ? `You won ${awards.length} titles` : 'You won a title'}
      offsetSidebar
      closeOnBackdrop={false}
      maxWidth="28rem"
      footer={
        <div className="p-4 border-t border-border bg-muted/50 flex justify-end gap-2 shrink-0">
          <Button variant="secondary" className="h-10 touch:h-11" onClick={onClose} disabled={saving}>
            Not now
          </Button>
          <Button className="h-10 touch:h-11" onClick={onWear} disabled={saving}>
            {saving ? 'Saving…' : 'Wear it'}
          </Button>
        </div>
      }
    >
      <div {...{ [OWN_DIALOG]: '' }} className="space-y-4">
        {several ? (
          <AwardChoice awards={awards} chosen={chosen} saving={saving} onChoose={onChoose} />
        ) : (
          <div className="flex rounded-lg border border-hairline/10 bg-card/40 px-4 py-3">
            <AwardText award={chosen} />
          </div>
        )}
        <div className="space-y-1 text-sm leading-5 text-muted-foreground">
          <p className="text-foreground">
            {several ? 'Which one do you want to wear next to your name?' : 'Do you want to wear it next to your name?'}
          </p>
          <p>You can also put it on later with Change Title in your profile menu.</p>
          {awards.some((award) => award.passesOn) && <p>A monthly title passes on to the next winner.</p>}
        </div>
        {failed && (
          <p role="alert" className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">
            Your title was not changed. Try again.
          </p>
        )}
      </div>
    </Modal>
  )
}
