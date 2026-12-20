import { AlertTriangle, Bot, CheckCircle2, OctagonX, ShieldCheck, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Spinner } from '@/app/components/ui/spinner'
import type { CodeReview, CodeReviewFinding, Draft } from '@/app/utils/mapUploadTypes'
import type { Tone } from '../../types'
import { formatDateTime, relTime } from '../../components/controls'
import { CODE_REVIEW_PENDING_LINE, CODE_REVIEW_RULE_LABEL, CODE_REVIEW_SEVERITY_LABEL, countLabel } from './reportLabels'
import { codeReviewChip, codeReviewState, draftFieldId, findingLocation, findingsBySeverity, type CodeReviewState } from './reportView'
import { MonoChip, Panel } from './Panel'
import { ToneChip } from './ToneChip'

const STATE_LOOK: Record<CodeReviewState, { icon: LucideIcon; tone: Tone }> = {
  pending: { icon: Bot, tone: 'accent' },
  allow: { icon: ShieldCheck, tone: 'emerald' },
  review: { icon: AlertTriangle, tone: 'amber' },
  failed: { icon: AlertTriangle, tone: 'amber' },
  deny: { icon: OctagonX, tone: 'red' },
  overridden: { icon: OctagonX, tone: 'red' },
}

function SeverityChip({ finding }: { finding: CodeReviewFinding }) {
  const { label, tone } = CODE_REVIEW_SEVERITY_LABEL[finding.severity]
  if (tone === 'muted') {
    return <span className="inline-flex items-center rounded-md border border-hairline/10 bg-hairline/5 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">{label}</span>
  }
  return <ToneChip tone={tone}>{label}</ToneChip>
}

function Finding({ finding }: { finding: CodeReviewFinding }) {
  return (
    <li className="space-y-1.5 px-4 py-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <SeverityChip finding={finding} />
        <MonoChip title={finding.package}>{findingLocation(finding)}</MonoChip>
        <span className="text-xs font-medium text-foreground">{CODE_REVIEW_RULE_LABEL[finding.rule]}</span>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">{finding.explanation}</p>
      {finding.evidence.length > 0 && (
        <pre className="max-h-48 overflow-auto rounded-lg border border-hairline/5 bg-background/40 px-3 py-2 font-mono text-[11px] leading-relaxed text-foreground/90">
          <code>{finding.evidence.join('\n')}</code>
        </pre>
      )}
    </li>
  )
}

function Findings({ review }: { review: CodeReview }) {
  const groups = findingsBySeverity(review.findings)
  if (groups.length === 0) return <p className="px-4 py-3 text-xs text-muted-foreground">No findings.</p>
  return (
    <div className="divide-y divide-hairline/5">
      {groups.map(({ severity, findings }) => (
        <section key={severity} aria-label={`${CODE_REVIEW_SEVERITY_LABEL[severity].label} findings`}>
          <h4 className="px-4 pt-3 text-[10px] uppercase tracking-wider text-muted-foreground">
            {CODE_REVIEW_SEVERITY_LABEL[severity].label} <span className="tabular-nums text-muted-foreground/60">{findings.length}</span>
          </h4>
          <ul className="divide-y divide-hairline/5">
            {findings.map((finding, i) => <Finding key={`${finding.package}-${finding.class}-${finding.function}-${i}`} finding={finding} />)}
          </ul>
        </section>
      ))}
    </div>
  )
}

function Gameplay({ review }: { review: CodeReview }) {
  if (review.gameplay.length === 0) return null
  return (
    <div className="space-y-1.5 px-4 py-3">
      <h4 className="text-[10px] uppercase tracking-wider text-muted-foreground">What each class does</h4>
      <dl className="space-y-1.5">
        {review.gameplay.map((entry, i) => (
          <div key={`${entry.class}-${i}`} className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <dt><MonoChip>{entry.class}</MonoChip></dt>
            <dd className="min-w-0 flex-1 basis-48 text-xs leading-relaxed text-foreground/90">{entry.description}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function Note({ tone, icon: Icon, title, children }: { tone: 'amber' | 'emerald'; icon: LucideIcon; title: string; children?: string | null }) {
  return (
    <div className={cn(
      'mx-4 mt-3 flex items-start gap-2 rounded-lg border p-3',
      tone === 'amber' ? 'border-amber-500/30 bg-amber-500/[0.07]' : 'border-emerald-500/30 bg-emerald-500/[0.07]',
    )}>
      <Icon className={cn('mt-0.5 size-3.5 shrink-0', tone === 'amber' ? 'text-amber-300' : 'text-emerald-300')} />
      <span className="min-w-0 space-y-1">
        <span className={cn('block text-xs font-medium', tone === 'amber' ? 'text-amber-200' : 'text-emerald-200')}>{title}</span>
        {children && <span className="block whitespace-pre-wrap break-words text-xs leading-relaxed text-foreground/90">{children}</span>}
      </span>
    </div>
  )
}

function ranLine(review: CodeReview): string | null {
  const parts = [review.model && `Read by ${review.model}`, review.finished_at && relTime(review.finished_at)].filter(Boolean)
  return parts.length > 0 ? parts.join(', ') : null
}

function costLine(review: CodeReview): string | null {
  if (review.cost_usd === null) return null
  const tokens = review.input_tokens !== null && review.output_tokens !== null
    ? ` (${review.input_tokens.toLocaleString('en-US')} in, ${review.output_tokens.toLocaleString('en-US')} out)`
    : ''
  return `Cost $${review.cost_usd.toFixed(2)}${tokens}`
}

export function AiReviewPanel({ draft, review }: { draft: Draft; review: CodeReview }) {
  const state = codeReviewState(review)
  const look = STATE_LOOK[state]
  const chip = codeReviewChip(state)
  const pending = state === 'pending'
  const ran = ranLine(review)
  const cost = costLine(review)
  const read = (state === 'review' || state === 'failed') && draft.acknowledgements.code_review
  return (
    <Panel
      id={draftFieldId(draft.id, 'review')}
      title="AI review"
      icon={look.icon}
      tone={look.tone}
      meta={pending ? 'This updates by itself.' : ran && <span title={review.finished_at ? formatDateTime(review.finished_at) : undefined}>{ran}</span>}
      actions={chip && (
        <>
          <ToneChip tone={chip.tone}>{chip.label}</ToneChip>
          {state === 'overridden' && <ToneChip tone="emerald">Overridden</ToneChip>}
          {read && <ToneChip tone="emerald">Read by an Admin</ToneChip>}
        </>
      )}
    >
      {pending ? (
        <p role="status" className="flex items-center gap-2 px-4 py-4 text-sm text-foreground/90">
          <Spinner className="size-4 text-accent-300" />{CODE_REVIEW_PENDING_LINE}
        </p>
      ) : (
        <div className="pb-3">
          {state === 'failed' && (
            <Note tone="amber" icon={AlertTriangle} title="The AI couldn't finish the review, so an Admin must read the code.">{review.reason}</Note>
          )}
          {state === 'overridden' && (
            <Note tone="emerald" icon={CheckCircle2} title="An Admin overrode the AI's decision">{review.override_reason}</Note>
          )}
          {review.summary && <p className="px-4 pt-3 text-sm leading-relaxed text-foreground">{review.summary}</p>}
          <Gameplay review={review} />
          {state !== 'failed' && (
            <>
              {review.findings.length > 0 && (
                <h4 className="px-4 pt-1 text-xs font-semibold text-foreground">{countLabel(review.findings.length, 'finding')}</h4>
              )}
              <Findings review={review} />
            </>
          )}
          {cost && <p className="px-4 pt-2 text-[11px] text-muted-foreground">{cost}</p>}
        </div>
      )}
    </Panel>
  )
}
