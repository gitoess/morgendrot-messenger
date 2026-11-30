'use client'

/**
 * F2 Paket 3: kopierbare ID-Zeile (Pulse/Settings) — reine UI.
 */

import { Check, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function SettingsCopyRow(p: {
  label: string
  value: string
  hint: string
  copied: boolean
  onCopy: () => void
  invalid?: boolean
  invalidHint?: string
}) {
  const has = p.value.length > 0
  return (
    <div className="rounded-md border border-border/60 bg-muted/15 px-2 py-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-foreground">{p.label}</p>
          <p className="mt-0.5 break-all font-mono text-[10px] text-muted-foreground">
            {has ? p.value : '— (nicht gesetzt)'}
          </p>
          {p.invalid && p.invalidHint ? (
            <p className="mt-1 text-[10px] text-amber-800 dark:text-amber-200/90">{p.invalidHint}</p>
          ) : null}
          <p className="mt-1 text-[10px] text-muted-foreground">{p.hint}</p>
        </div>
        <Button
          type="button"
          size="icon"
          variant="outline"
          className="h-8 w-8 shrink-0"
          disabled={!has}
          onClick={p.onCopy}
          aria-label={`${p.label} kopieren`}
        >
          {p.copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
        </Button>
      </div>
    </div>
  )
}
