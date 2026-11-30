'use client'

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  BarChart3,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  FileText,
  Headphones,
  Image as ImageIcon,
  Link2,
  MessageSquareText,
  Mic,
  Video,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ContactPhonebookCard } from '@/frontend/components/contact-phonebook-card'
import type { ContactMeshEntryClient } from '@/frontend/lib/api'
import type { Message } from '@/frontend/lib/types'
import { countConversationMediaStats, firstMessageIdForMediaKind, type InboxConversationMediaStats } from '@/frontend/lib/inbox-conversation-media-stats'
import { lookupContactEntry } from '@/frontend/lib/contact-display'
import { messagesForContactConversation } from '@/frontend/lib/contact-conversation-filter'
import { parseCompactImageMessage } from '@/frontend/lib/compact-image-wire'
import { reconstructCompactImageToDataUrlWithMeta } from '@/frontend/lib/compact-image-canvas'
import { resolveContactSidebarDisplayName } from '@/frontend/lib/conversation-sidebar-items'
import {
  contactHasAnyMailboxSlot,
  readContactMailboxSlots,
  readProfileContactMailboxSlotOverride,
} from '@/frontend/lib/contact-mailbox-slots'
import { buildContactInfoSections } from '@/frontend/lib/messenger-entity-info-model'
import { CONTACT_PHONEBOOK_META_CHANGED_EVENT, readContactNotes } from '@/frontend/lib/contact-phonebook-meta-store'
import { TechnicalIdRow, TechnicalIdSection } from '@/frontend/components/technical-id-row'
import { ChatViewMediaGallery } from '@/frontend/components/chat-view-media-gallery'
import { ChatViewVisitenkarteShare } from '@/frontend/components/chat-view-visitenkarte-share'
import { ContactAvatarEditor } from '@/frontend/components/contact-avatar-editor'
import { resolvePrivateMailboxForShare } from '@/frontend/lib/resolve-private-mailbox-for-share'
import { getDirectChatEcdhOwnPubRawBase64 } from '@/frontend/lib/direct-chat-ecdh-session'
import { copyTextSafe } from '@/frontend/lib/copy-text-safe'

function shortHex(id: string): string {
  const t = id.trim()
  if (t.length < 14) return t
  return `${t.slice(0, 8)}…${t.slice(-6)}`
}

function CopyableGlanceRow(p: {
  label: string
  /** Vollwert zum Kopieren; leer = nicht kopierbar. */
  copyValue?: string
  /** Kurzanzeige (Default: copyValue gekürzt bzw. raw). */
  display?: string
  hint?: string
  emptyText?: string
}) {
  const [copied, setCopied] = useState(false)
  const raw = (p.copyValue ?? '').trim()
  const display = (p.display ?? (raw ? shortHex(raw) : '')).trim()
  const canCopy = Boolean(raw)

  if (!canCopy) {
    return (
      <li className="text-sm">
        <span className="text-muted-foreground">{p.label} · </span>
        <span className="text-muted-foreground">{p.emptyText ?? '—'}</span>
        {p.hint ? <span className="mt-0.5 block text-xs text-muted-foreground">{p.hint}</span> : null}
      </li>
    )
  }

  return (
    <li>
      <button
        type="button"
        className="group flex w-full items-start gap-2 rounded-md px-1 py-1 text-left text-sm hover:bg-muted/50"
        title={`${raw} — tippen zum Kopieren`}
        onClick={() => {
          void copyTextSafe(raw).then((r) => {
            if (!r.ok) return
            setCopied(true)
            window.setTimeout(() => setCopied(false), 1600)
          })
        }}
      >
        <span className="min-w-0 flex-1">
          <span className="text-muted-foreground">{p.label} · </span>
          <span className="break-all font-mono text-xs text-foreground underline-offset-2 group-hover:underline">
            {display}
          </span>
          {p.hint ? <span className="mt-0.5 block text-xs text-muted-foreground">{p.hint}</span> : null}
        </span>
        <span className="mt-0.5 inline-flex shrink-0 items-center gap-0.5 text-[10px] text-muted-foreground group-hover:text-foreground">
          {copied ? <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" /> : <Copy className="h-3 w-3" />}
          {copied ? 'Kopiert' : 'Kopieren'}
        </span>
      </button>
    </li>
  )
}

function SelfReachabilityStatus(p: {
  address: string
  telegramChatId?: string | null
  meshNodeId?: string | null
}) {
  const mb = resolvePrivateMailboxForShare()
  const tg = (p.telegramChatId ?? '').trim()
  const mesh = (p.meshNodeId ?? '').trim()
  const ecdh = typeof window !== 'undefined' ? Boolean(getDirectChatEcdhOwnPubRawBase64()) : false

  return (
    <section className="space-y-1 rounded-lg border border-border bg-muted/20 px-2 py-2">
      <p className="px-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        Auf einen Blick
      </p>
      <ul className="space-y-0.5">
        <CopyableGlanceRow label="IOTA" copyValue={p.address} />
        <CopyableGlanceRow
          label="Private Mailbox"
          copyValue={mb.objectId || undefined}
          hint={mb.objectId ? mb.statusHint : undefined}
          emptyText={mb.statusHint}
        />
        <CopyableGlanceRow label="Telegram" copyValue={tg || undefined} display={tg || undefined} emptyText="nicht gesetzt" />
        <CopyableGlanceRow label="Funk" copyValue={mesh || undefined} display={mesh || undefined} emptyText="keine Node-ID" />
        <li className="px-1 py-1 text-sm">
          <span className="text-muted-foreground">Peering (ECDH) · </span>
          {ecdh ? 'bereit' : 'noch kein Pub in der Sitzung'}
        </li>
      </ul>
    </section>
  )
}

export type ChatViewContactDetailDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  address: string | null
  entry?: ContactMeshEntryClient
  directory: Record<string, ContactMeshEntryClient>
  messages: readonly Message[]
  myAddress: string
  connectedAddresses?: string[]
  isFavorite: boolean
  onToggleFavorite: () => void
  onEdit: () => void
  onShowQr: () => void
  onRemove: () => void
  onSelectForMessenger?: () => void
  /** Aktive Package-ID (Settings / ApiStatus) — nur Anzeige. */
  packageId?: string
  /** Medienzeile tippen → Nachricht im Posteingang fokussieren. */
  onFocusMessage?: (messageId: string) => void
  /** Wenn Adresse = eigene Wallet: Peering-QR / Kontakt-ID wie bisher im Ich-Profil. */
  selfWalletPanel?: ReactNode
  /** Visitenkarte-Klartext in den Composer legen. */
  onInsertVisitenkarteMessage?: (plainText: string) => void
}

function MediaStatRow(p: {
  icon: React.ReactNode
  label: string
  count: number
  onClick?: () => void
}) {
  if (p.count <= 0) return null
  const inner = (
    <>
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted/50 text-muted-foreground">
        {p.icon}
      </span>
      <span className="text-sm text-foreground">
        <strong>{p.count}</strong> {p.label}
      </span>
    </>
  )
  if (p.onClick) {
    return (
      <button
        type="button"
        onClick={p.onClick}
        className="flex w-full items-center gap-3 rounded-lg border border-border/60 px-3 py-2.5 text-left transition-colors hover:bg-muted/50"
      >
        {inner}
      </button>
    )
  }
  return <div className="flex items-center gap-3 rounded-lg border border-border/60 px-3 py-2.5">{inner}</div>
}

function MediaStatsPanel(p: {
  stats: InboxConversationMediaStats
  textCount: number
  onFocusText?: () => void
  onFocusMediaKind?: (kind: keyof InboxConversationMediaStats) => void
}) {
  const rows = [
    { icon: <MessageSquareText className="h-4 w-4" />, label: 'Textnachrichten', count: p.textCount, kind: null as null | keyof InboxConversationMediaStats },
    { icon: <ImageIcon className="h-4 w-4" />, label: 'Fotos', count: p.stats.photos, kind: 'photos' as const },
    { icon: <Video className="h-4 w-4" />, label: 'Videos', count: p.stats.videos, kind: 'videos' as const },
    { icon: <FileText className="h-4 w-4" />, label: 'Dateien', count: p.stats.files, kind: 'files' as const },
    { icon: <Headphones className="h-4 w-4" />, label: 'Audiodateien', count: p.stats.audioFiles, kind: 'audioFiles' as const },
    { icon: <Link2 className="h-4 w-4" />, label: 'Geteilte Links', count: p.stats.sharedLinks, kind: 'sharedLinks' as const },
    { icon: <BarChart3 className="h-4 w-4" />, label: 'Umfragen', count: p.stats.polls, kind: 'polls' as const },
    { icon: <Mic className="h-4 w-4" />, label: 'Sprachnachrichten', count: p.stats.voiceMessages, kind: 'voiceMessages' as const },
    { icon: <ImageIcon className="h-4 w-4" />, label: 'GIFs', count: p.stats.gifs, kind: 'gifs' as const },
  ].filter((r) => r.count > 0)

  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">Noch keine Nachrichten in diesem Verlauf.</p>
  }

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {rows.map((r) => (
        <MediaStatRow
          key={r.label}
          icon={r.icon}
          label={r.label}
          count={r.count}
          onClick={
            r.kind == null
              ? p.onFocusText
              : p.onFocusMediaKind
                ? () => p.onFocusMediaKind?.(r.kind!)
                : undefined
          }
        />
      ))}
    </div>
  )
}

function ConversationPhotoThumbnails(p: {
  messages: readonly Message[]
  onOpenMessage?: (messageId: string) => void
}) {
  const candidates = useMemo(() => {
    const out: { id: string; dataUrl?: string; label: string }[] = []
    for (const m of p.messages) {
      const content = `${m.content ?? ''}`
      const dataMatch = content.match(/data:image\/[a-z+]+;base64,[A-Za-z0-9+/=]+/i)
      if (dataMatch) {
        out.push({ id: m.id, dataUrl: dataMatch[0], label: 'Foto' })
        continue
      }
      if (parseCompactImageMessage(content)) {
        out.push({ id: m.id, label: 'Bild' })
      }
    }
    return out.slice(0, 12)
  }, [p.messages])

  const [urls, setUrls] = useState<Record<string, string>>({})

  useEffect(() => {
    let alive = true
    void (async () => {
      const next: Record<string, string> = {}
      for (const c of candidates) {
        if (c.dataUrl) {
          next[c.id] = c.dataUrl
          continue
        }
        const msg = p.messages.find((m) => m.id === c.id)
        if (!msg) continue
        const parsed = parseCompactImageMessage(`${msg.content ?? ''}`)
        if (!parsed) continue
        try {
          const r = await reconstructCompactImageToDataUrlWithMeta(parsed.blobBase64)
          if (r.dataUrl) next[c.id] = r.dataUrl
        } catch {
          /* Vorschau optional */
        }
      }
      if (alive) setUrls(next)
    })()
    return () => {
      alive = false
    }
  }, [candidates, p.messages])

  if (candidates.length === 0) return null

  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
      {candidates.map((c) => {
        const src = urls[c.id]
        return (
          <button
            key={c.id}
            type="button"
            className="aspect-square overflow-hidden rounded-lg border border-border/60 bg-muted/30 transition-colors hover:ring-2 hover:ring-primary/40"
            title={c.label}
            onClick={() => p.onOpenMessage?.(c.id)}
          >
            {src ? (
              <img src={src} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground">
                <ImageIcon className="h-6 w-6" />
              </div>
            )}
          </button>
        )
      })}
    </div>
  )
}

export function ChatViewContactDetailDialog(p: ChatViewContactDetailDialogProps) {
  const address = p.address?.trim() ?? ''
  const entry = p.entry ?? (address ? lookupContactEntry(p.directory, address) : undefined)
  const displayName = address
    ? resolveContactSidebarDisplayName(p.directory, address, entry)
    : ''
  const [techOpen, setTechOpen] = useState(false)
  const [notesRev, setNotesRev] = useState(0)
  useEffect(() => {
    const bump = () => setNotesRev((n) => n + 1)
    window.addEventListener(CONTACT_PHONEBOOK_META_CHANGED_EVENT, bump)
    return () => window.removeEventListener(CONTACT_PHONEBOOK_META_CHANGED_EVENT, bump)
  }, [])
  const localNote = useMemo(() => {
    void notesRev
    return address ? readContactNotes()[address.trim().toLowerCase()] : undefined
  }, [address, notesRev])

  const conversationMessages = useMemo(() => {
    if (!address || !p.myAddress.trim()) return []
    return messagesForContactConversation(p.messages, p.myAddress, address, entry, p.directory)
  }, [address, p.messages, p.myAddress, entry, p.directory])

  const mediaStats = useMemo(() => countConversationMediaStats(conversationMessages), [conversationMessages])
  const textCount = useMemo(() => {
    const mediaLike =
      mediaStats.photos +
      mediaStats.videos +
      mediaStats.files +
      mediaStats.audioFiles +
      mediaStats.voiceMessages +
      mediaStats.polls +
      mediaStats.gifs
    return Math.max(0, conversationMessages.length - mediaLike)
  }, [conversationMessages.length, mediaStats])

  const connectedSet = useMemo(
    () => new Set((p.connectedAddresses ?? []).map((a) => a.trim().toLowerCase())),
    [p.connectedAddresses]
  )

  const infoSections = useMemo(() => {
    if (!address) return []
    return buildContactInfoSections({
      address,
      entry,
      slotOverrides: {
        ...readContactMailboxSlots(entry),
        ...readProfileContactMailboxSlotOverride(address),
      },
      messages: conversationMessages,
      packageId: p.packageId,
    })
  }, [address, entry, conversationMessages, p.packageId])

  if (!address) return null

  const isSelf =
    Boolean(p.myAddress.trim()) && address.toLowerCase() === p.myAddress.trim().toLowerCase()
  const hasLora = Boolean(entry?.meshNodeId?.trim())
  const hasPrivateMailbox = entry ? contactHasAnyMailboxSlot(entry, address) : false
  const loraOnly = hasLora && !connectedSet.has(address.toLowerCase())

  const focusFirst = () => {
    const first = conversationMessages[0]
    if (first) {
      p.onFocusMessage?.(first.id)
      p.onOpenChange(false)
    }
  }

  return (
    <Dialog open={p.open} onOpenChange={p.onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{displayName || (isSelf ? 'Ich' : 'Kontakt')}</DialogTitle>
          <DialogDescription>
            {isSelf
              ? 'Deine ID, Peering und was Partner von dir brauchen.'
              : 'Adresse, Sendepfade und Medien. Technische Mailbox-IDs unter Mehr.'}
          </DialogDescription>
        </DialogHeader>

        {isSelf && p.selfWalletPanel ? (
          <section className="space-y-2 rounded-lg border border-border bg-muted/20 px-3 py-2.5">
            {p.selfWalletPanel}
          </section>
        ) : null}

        {isSelf ? (
          <SelfReachabilityStatus
            address={address}
            telegramChatId={entry?.telegramChatId}
            meshNodeId={entry?.meshNodeId}
          />
        ) : null}

        {/^0x[a-fA-F0-9]{64}$/i.test(address) ? (
          <ContactAvatarEditor address={address} label={displayName || address.slice(0, 10)} />
        ) : null}

        {isSelf ? (
          <ChatViewVisitenkarteShare
            address={address}
            displayName={displayName}
            telegramChatId={entry?.telegramChatId}
            meshNodeId={entry?.meshNodeId}
            onSendAsMessage={p.onInsertVisitenkarteMessage}
          />
        ) : null}

        {isSelf ? null : (
          <section className="space-y-2 rounded-lg border border-border bg-muted/20 px-3 py-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Adresse</p>
            <p className="break-all font-mono text-xs text-foreground">{address}</p>
            <p className="pt-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Sendepfade
            </p>
            <ul className="space-y-1 text-sm text-foreground">
              <li>Online / IOTA — diese 0x-Adresse</li>
              <li>
                {entry?.meshNodeId?.trim()
                  ? `Funk — Node ${entry.meshNodeId.trim()}`
                  : 'Funk — keine Node-ID im Telefonbuch'}
              </li>
              <li>
                {entry?.telegramChatId?.trim()
                  ? `Telegram — Chat-ID ${entry.telegramChatId.trim()}`
                  : 'Telegram — keine Chat-ID im Telefonbuch'}
              </li>
            </ul>
          </section>
        )}

        {isSelf ? null : entry ? (
          <ContactPhonebookCard
            address={address}
            entry={entry}
            displayName={displayName}
            isFavorite={p.isFavorite}
            isOnline={connectedSet.has(address.toLowerCase())}
            hasLora={hasLora}
            hasPrivateMailbox={hasPrivateMailbox}
            loraOnly={loraOnly}
            expanded
            onToggleExpand={() => undefined}
            onToggleFavorite={p.onToggleFavorite}
            onEdit={p.onEdit}
            onShowQr={p.onShowQr}
            onRemove={p.onRemove}
            onRecordContact={() => undefined}
            onSelectForMessenger={p.onSelectForMessenger}
            hideChannelIds
            isSelf={false}
            note={localNote}
          />
        ) : (
          <p className="text-sm text-muted-foreground">Kein Telefonbuch-Eintrag — nur Adresse bekannt.</p>
        )}

        <section className="space-y-3 border-t border-border pt-4">
          <h3 className="text-sm font-semibold text-foreground">
            {isSelf ? 'Notizen & Medien (an mich)' : 'Geteilte Medien & Inhalte'}
          </h3>
          <p className="text-xs text-muted-foreground">
            {conversationMessages.length}{' '}
            {conversationMessages.length === 1 ? 'Nachricht' : 'Nachrichten'}{' '}
            {isSelf ? 'im Verlauf mit dir selbst.' : 'in diesem 1:1-Verlauf.'}
          </p>
          <MediaStatsPanel
            stats={mediaStats}
            textCount={textCount}
            onFocusText={conversationMessages.length > 0 ? focusFirst : undefined}
            onFocusMediaKind={
              p.onFocusMessage
                ? (kind) => {
                    const id = firstMessageIdForMediaKind(conversationMessages, kind)
                    if (!id) return
                    p.onFocusMessage?.(id)
                    p.onOpenChange(false)
                  }
                : undefined
            }
          />
          <ChatViewMediaGallery messages={[...conversationMessages]} compact />
        </section>

        <section className="border-t border-border pt-4">
          <button
            type="button"
            className="flex w-full items-center justify-between gap-2 rounded-lg border border-border bg-muted/20 px-3 py-2.5 text-left text-sm font-semibold text-foreground hover:bg-muted/40"
            onClick={() => setTechOpen((v) => !v)}
            aria-expanded={techOpen}
          >
            <span>{isSelf ? 'Mehr — Mailboxen & IDs' : 'Mehr — Identität & Mailboxen'}</span>
            {techOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
          {techOpen ? (
            <div className="mt-3 space-y-4">
              {infoSections.map((section) => (
                <TechnicalIdSection key={section.id} title={section.title}>
                  {section.fields.length === 0 ? (
                    <p className="text-[11px] text-muted-foreground">{section.note ?? '—'}</p>
                  ) : (
                    <>
                      {section.fields.map((f) => (
                        <TechnicalIdRow
                          key={f.id}
                          label={f.label}
                          value={f.value}
                          copyable={f.copyable}
                          hint={f.hint}
                          href={f.href}
                          hrefLabel={f.hrefLabel}
                        />
                      ))}
                      {section.note ? (
                        <p className="border-t border-border/50 pt-2 text-[10px] text-muted-foreground">
                          {section.note}
                        </p>
                      ) : null}
                    </>
                  )}
                </TechnicalIdSection>
              ))}
            </div>
          ) : null}
        </section>
      </DialogContent>
    </Dialog>
  )
}
