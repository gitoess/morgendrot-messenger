'use client'

import { useState } from 'react'
import { Check, ChevronDown, ChevronRight, Copy } from 'lucide-react'
import { maskWalletAddress } from '@/frontend/lib/contact-phonebook-format'
import { LazyPeeringQrActions } from '@/frontend/components/lazy/messenger-scope-b'
import { ChatViewMyTelegramInline } from '@/frontend/components/chat-view-my-telegram-inline'
import { copyTextSafe } from '@/frontend/lib/copy-text-safe'

/** Meine Kontakt-ID + Peering-QR (Sidebar „Meine Daten“). */
export type ChatViewMyWalletIdInlineProps = {
  myAddressLine: string
  displayName?: string
  /** Eigene Telegram Chat-ID (Telefonbuch). */
  myTelegramChatId?: string | null
  /** Im Kontakt-Detail „Ich“: TG steht schon unter Sendepfade — hier weglassen. */
  hideTelegram?: boolean
  /** Kontakt-ID-Zeile ausblenden (wenn „Auf einen Blick“ sie schon hat). */
  hideAddress?: boolean
  /** Peering-Aktionen zugeklappt starten (Default bei panel: true). */
  peeringCollapsed?: boolean
  onPeeringImported?: (r: {
    address: string
    displayName?: string
    peerPubStored: boolean
    networkApplied?: string[]
  }) => void
  onPeeringStatus?: (msg: string) => void
  variant?: 'compact' | 'panel'
}

export function ChatViewMyWalletIdInline(p: ChatViewMyWalletIdInlineProps) {
  const full = (p.myAddressLine || '').trim()
  const valid = /^0x[a-fA-F0-9]{64}$/i.test(full)
  const [copied, setCopied] = useState(false)
  const panel = p.variant === 'panel'
  const peeringStartCollapsed = p.peeringCollapsed ?? panel
  const [peeringOpen, setPeeringOpen] = useState(!peeringStartCollapsed)

  if (!valid) return null

  const copy = () => {
    void copyTextSafe(full).then((r) => {
      if (!r.ok) return
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  return (
    <div
      className={
        panel
          ? 'flex w-full min-w-0 flex-col gap-2'
          : 'flex w-full min-w-0 flex-col gap-2 border-t border-border/50 pt-1.5 sm:w-auto sm:min-w-[14rem]'
      }
    >
      {p.hideAddress ? null : (
        <div className="flex min-w-0 flex-col gap-1">
          <span className={panel ? 'text-xs font-semibold text-muted-foreground' : 'text-[10px] text-muted-foreground'}>
            Meine Kontakt-ID
          </span>
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={copy}
              className={
                panel
                  ? 'min-w-0 truncate rounded-md px-1 py-0.5 text-left font-mono text-sm text-foreground hover:bg-muted/60'
                  : 'min-w-0 truncate rounded px-0.5 font-mono text-[10px] text-foreground/85 hover:bg-muted/60'
              }
              title={`${full} — tippen zum Kopieren`}
            >
              {maskWalletAddress(full, 8, 6)}
            </button>
            <button
              type="button"
              onClick={copy}
              className={
                panel
                  ? 'inline-flex shrink-0 items-center gap-1 rounded-lg border border-border bg-muted/50 px-2 py-1 text-[11px] text-foreground hover:bg-muted'
                  : 'shrink-0 rounded px-1.5 py-0.5 text-[10px] text-muted-foreground hover:bg-muted hover:text-foreground'
              }
              title="Volle 0x-Adresse kopieren"
            >
              {copied ? (
                <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
                  <Check className="h-3.5 w-3.5" aria-hidden />
                  Kopiert
                </span>
              ) : (
                <span className="inline-flex items-center gap-0.5">
                  <Copy className="h-3.5 w-3.5" aria-hidden />
                  Kopieren
                </span>
              )}
            </button>
          </div>
        </div>
      )}

      <div className="rounded-lg border border-border/60 bg-background/40">
        <button
          type="button"
          className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left"
          onClick={() => setPeeringOpen((v) => !v)}
          aria-expanded={peeringOpen}
        >
          <span>
            <span className="block text-xs font-semibold text-foreground">Peering</span>
            <span className="mt-0.5 block text-[11px] text-muted-foreground">
              {peeringOpen ? 'QR zeigen / scannen / einfügen' : 'Zugeklappt — für Partner-Handshake'}
            </span>
          </span>
          {peeringOpen ? (
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
          ) : (
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          )}
        </button>
        {peeringOpen ? (
          <div className="border-t border-border/50 px-2.5 pb-2.5 pt-2">
            <LazyPeeringQrActions
              myAddress={full}
              displayName={p.displayName}
              onImported={p.onPeeringImported}
              onStatus={p.onPeeringStatus}
              className="flex flex-wrap gap-1.5"
            />
          </div>
        ) : null}
      </div>

      {p.hideTelegram ? null : (
        <ChatViewMyTelegramInline
          myTelegramChatId={p.myTelegramChatId}
          variant={panel ? 'panel' : 'compact'}
        />
      )}
    </div>
  )
}
