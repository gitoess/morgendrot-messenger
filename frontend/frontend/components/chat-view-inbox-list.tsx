'use client'

/**
 * Inbox list: renders mailbox + mesh-merged messages as rows (plain messages + slideshow groups).
 *
 * **Meshtastic (möglichst 1:1):** Funkpfad = Standard Meshtastic (Routing, Store-and-Forward, BLE zum Host).
 * Diese Komponente zeigt nur bereits zusammengeführte `Message`-Objekte – kein eigenes Mesh-Routing.
 *
 * **Morgendrot / Eigenlogik:** IOTA-Mailbox-Fetch und Merge mit lokalen Mesh-Nachrichten (`loadMessages` in der View),
 * MORG_*-Wire-Darstellung in `ChatMessageBody`, Slideshow aus `MORG_SLIDE_V1`, LoRa Luma/Chroma- und S-ARQ-Segment-Korrelation in
 * `buildChatInboxRows`. Zeilen-⋯ = Operativ (Weiterleiten, Burn, …); Lesen/Kopieren/Vorlesen unter dem Text;
 * Export/Medien/Hash/.morg-pkg → Posteingang-Optionen / Auswahl.
 *
 * Details zum Baukasten: `docs/MESHTASTIC-BUILDING-BLOCKS.md`
 *
 * Wird von `ChatViewInboxPanel` zusammen mit `ChatViewInboxToolbar` eingebunden.
 */

import {
  Copy,
  Download,
  ExternalLink,
  Forward,
  Inbox,
  Link2,
  Lock,
  MessageCircle,
  MoreHorizontal,
  Package,
  Reply,
  ShieldCheck,
  Pin,
  Star,
  Trash2,
  UserPlus,
  Volume2,
} from 'lucide-react'
import {
  inboxTransportIconKey,
  messengerTransportMeta,
} from '@/frontend/lib/messenger-send-path-icons'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import { ChatMessageBody } from '@/frontend/components/chat-message-body'
import { ContactAvatarThumb } from '@/frontend/components/contact-avatar-thumb'
import { isNftGateMessageWire } from '@/frontend/lib/nft-gate-dek-capsule'
import { isPassphraseMessageWire } from '@/frontend/lib/passphrase-message-crypto'
import { parseHandoffZipWire } from '@/frontend/lib/handoff-iota-wire'
import { queueHandoffZipFromInbox } from '@/frontend/lib/handoff-pending-inbox'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { SlideShowCrossfade } from '@/frontend/components/slide-show-crossfade'
import type { ChatInboxRow } from '@/frontend/features/inbox/chat-view-inbox-rows'
import { inboxMessageRowStableKey } from '@/frontend/features/inbox/chat-view-inbox-rows'
import {
  downloadInboxMessagePlainText,
  downloadSneakernetPackage,
} from '@/frontend/lib/sneakernet-export'
import { downloadMorgMediaFilesDirect } from '@/frontend/lib/einsatzprotokoll-export'
import type { Message } from '@/frontend/lib/types'
import type { ContactMeshEntryClient } from '@/frontend/lib/api'
import { contactDisplayLabel } from '@/frontend/lib/contact-display'
import { formatInboxLoadError, INBOX_BASIS_OFFLINE_HEADLINE } from '@/frontend/features/inbox/inbox-load-error'
import { addressMatchesIdentity, isMessageOutgoing } from '@/frontend/features/inbox/inbox-partner-filter'
import {
  formatTelegramOutboundRecipientLine,
  telegramOutboundCounterpartyKeys,
} from '@/frontend/lib/telegram-outbound-inbox'
import type { InboxFeedReadPort } from '@/frontend/features/messenger-ports'
import { openProtokollAnchorDialogFromPrefill, openR1CourierDialogFromPrefill } from '@/frontend/lib/messenger-imperative-dialogs'
import {
  isStealthInboxMessage,
  isTeamBroadcastInboxMessage,
  stealthPurgeHint,
  teamBroadcastPurgeHint,
} from '@/frontend/lib/mailbox-purge-routing'
import { BURN_EVENT_NOT_PURGEABLE_HINT } from '@/frontend/lib/inbox-burn-on-read'
import { useInboxBurnOnRead } from '@/frontend/hooks/use-inbox-burn-on-read'
import { EinsatzInboxMessageBadges } from '@/frontend/components/einsatz-inbox-message-badges'
import { useEinsatzInboxBadges } from '@/frontend/hooks/use-einsatz-inbox-badges'
import {
  inboxExplorerBadgeLabel,
  resolveInboxMessageExplorerTarget,
} from '@/frontend/lib/inbox-message-explorer'
import {
  formatInboxDayHeading,
  formatInboxMessageTime,
  isInboxTimestampKnown,
  inboxMessageDayKey,
} from '@/frontend/lib/inbox-chat-layout-pref'
import { inboxChatBubbleTransportClass } from '@/frontend/lib/inbox-chat-bubble-transport'
import { canSpeakGermanText, speakOrStopGermanText } from '@/frontend/lib/speak-text-de'
import { Fragment } from 'react'

function isRowMeshLike(msg: Message): boolean {
  if (msg.source === 'mesh') return true
  if (Array.isArray(msg.transports) && msg.transports.includes('mesh')) return true
  return false
}

function as0xAddress(v: string | undefined): string | undefined {
  const t = (v || '').trim()
  return /^0x[a-fA-F0-9]{64}$/i.test(t) ? t : undefined
}

function buildR1CourierPrefillFromMessage(msg: Message, myAddress: string) {
  const from = as0xAddress(msg.from)
  const me = as0xAddress(myAddress)
  const sender = from ?? me ?? ''
  const recipient = as0xAddress(msg.recipient) ?? ''
  return {
    builderSender: sender,
    builderRecipient: recipient,
    builderPayload: (msg.content ?? '').trim(),
  }
}

export type ChatViewInboxListProps = InboxFeedReadPort & {
  loadError: string | null
  /** true: Inbox wird aktuell aus lokalem Cache angezeigt (Live-Fetch fehlgeschlagen). */
  inboxFromCache?: boolean
  /** Alter des Cache-Snapshots in Minuten. */
  inboxCacheAgeMinutes?: number | null
  /** Letzter erfolgreicher Live-Ladepfad. */
  inboxLiveSource?: 'rpc' | 'api' | null
  /** GET /api/status derzeit nicht erreichbar (zusätzlicher Hinweis bei leerem Posteingang). */
  basisUnreachable?: boolean
  inboxRows: ChatInboxRow[]
  /** Kontaktverzeichnis für Anzeigenamen neben 0x… */
  contactDirectory: Record<string, ContactMeshEntryClient>
  isMeshVerifiedForAddress: (address: string) => boolean
  onHideInboxMessageLocal: (id: string) => void
  onPurgeInboxMessageChain: (msg: Message) => void | Promise<void>
  /** Text ins Composer-Feld; optional mit Absenderzeile. */
  onForwardMessage?: (msg: Message, includeSender: boolean) => void
  /** H.32a: Kanal + Sendepfad für Antwort vorbereiten (sendet nicht). */
  onReplyToMessage?: (msg: Message) => void
  toggleProtokollMark: (id: string) => void
  protokollMarkedIds: Set<string>
  /** M3 Pinnwand: lokal anheften */
  pinnedPinnwandIds?: Set<string>
  onTogglePinnedPinnwand?: (id: string) => void
  showPinnwandPinActions?: boolean
  inboxSelectMode: boolean
  selectedInboxIds: Set<string>
  toggleInboxSelection: (id: string) => void
  /** Funk-Empfang: Banner schließen (Fortschritt/Fehler). */
  onDismissMeshInboundBanner?: (id: string) => void
  loadingMore?: boolean
  loadMoreInbox?: () => void
  inboxHasMore?: boolean
  /** Absender (0x…) ins Telefonbuch — POST /api/contact-label */
  onAddSenderToContactBook?: (address: string) => void | Promise<void>
  /** S-ARQ: `MORG_NAK_V1`-Wire über Meshtastic Klartext (Broadcast oder konfigurierte Node-ID). */
  onSarqNakWire?: (wire: string) => void | Promise<void>
  /** Filter versteckt geladene Mailbox/verschlüsselte Zeilen. */
  inboxVisibilityHint?: string | null
  isInboxMessageUnread?: (msg: Message) => boolean
  isPinnwandInboxMessage?: (msg: Message) => boolean
  /** § H.33 — RPC/Netz-Hinweis für Explorer-Links (optional). */
  einsatzRpcHint?: string
  /** Composer/Connect läuft — Antworten-Button sperren. */
  sending?: boolean
  /** Badge-Klick → Listenfilter (nicht Sendemodus). */
  onApplyDirectionFilter?: (d: 'all' | 'in' | 'out') => void
  onApplyWireFilter?: (f: 'all' | 'encrypted' | 'plaintext') => void
  /** Schlanke Messenger-Blasen (Default: Detail/Forensik). */
  chatLayout?: boolean
  /** Chat-Ansicht: Absendername (z. B. bei „Alle“). */
  chatShowSenderName?: boolean
}

export function ChatViewInboxList(p: ChatViewInboxListProps) {
  const { burnOnReadEnabled } = useInboxBurnOnRead()
  const chatLayout = p.chatLayout === true
  const chatShowSenderName = p.chatShowSenderName === true
  const {
    loadError,
    inboxFromCache = false,
    inboxCacheAgeMinutes = null,
    inboxLiveSource = null,
    basisUnreachable = false,
    messages,
    inboxRows,
    myAddress,
    contactDirectory,
    isMeshVerifiedForAddress,
    onHideInboxMessageLocal,
    onPurgeInboxMessageChain,
    onForwardMessage,
    onReplyToMessage,
    toggleProtokollMark,
    protokollMarkedIds,
    pinnedPinnwandIds = new Set(),
    onTogglePinnedPinnwand,
    showPinnwandPinActions = false,
    inboxSelectMode,
    selectedInboxIds,
    toggleInboxSelection,
    onDismissMeshInboundBanner,
    loadingMore = false,
    loadMoreInbox,
    inboxHasMore = false,
    onAddSenderToContactBook,
    onSarqNakWire,
    inboxVisibilityHint = null,
    isInboxMessageUnread,
    isPinnwandInboxMessage,
    sending = false,
    onApplyDirectionFilter,
    onApplyWireFilter,
  } = p

  const { getBadgesForMessage } = useEinsatzInboxBadges(messages)

  const visibilityHintBanner = inboxVisibilityHint ? (
    <div className="p-3 pb-0">
      <div className="rounded-lg border border-sky-500/35 bg-sky-500/[0.08] px-3 py-2 text-sm text-sky-950 dark:text-sky-100">
        {inboxVisibilityHint}
      </div>
    </div>
  ) : null

  const loadErrorBanner = loadError ? (
    (() => {
      const formatted = formatInboxLoadError(loadError)
      const showOfflineDetail = formatted.headline === INBOX_BASIS_OFFLINE_HEADLINE
      return (
        <div className="p-6 pb-3">
          <div className="mx-auto max-w-lg rounded-xl border border-amber-500/40 bg-amber-500/[0.08] px-4 py-5 text-center dark:bg-amber-950/25">
            <p className="text-base font-semibold text-amber-950 dark:text-amber-100">{formatted.headline}</p>
            {showOfflineDetail ? (
              <p className="mt-2 text-sm leading-snug text-amber-900/90 dark:text-amber-100/90">
                Posteingang von der Basis nicht lesbar. Bereits empfangene Funk-Nachrichten erscheinen weiter unten, sobald
                vorhanden. Technische Meldung:
              </p>
            ) : null}
            {showOfflineDetail ? (
              <p className="mt-2 break-all text-sm text-muted-foreground">{formatted.detail}</p>
            ) : null}
            <p className="mt-4 text-xs text-muted-foreground">
              Wenn nicht alle Nachrichten sichtbar sind, bitte „Aktualisieren“.
            </p>
          </div>
        </div>
      )
    })()
  ) : null

  const cacheModeBanner =
    inboxFromCache === true ? (
      <div className="p-3 pb-0">
        <div className="mx-auto max-w-3xl rounded-xl border border-amber-500/45 bg-amber-500/[0.08] px-4 py-3 text-amber-950 dark:text-amber-100">
          <p className="text-sm font-semibold">
            Morgendrot-Basis nicht erreichbar — Posteingang aus Zwischenspeicher (vor{' '}
            {Math.max(0, Number(inboxCacheAgeMinutes ?? 0))} Min., TTL 30 Min.
            {inboxLiveSource === 'rpc' ? ', zuletzt per Direkt-RPC' : ''})
          </p>
          <p className="mt-1 text-xs text-amber-900/90 dark:text-amber-100/90">
            Live-Aktualisierung über den Server ist gerade nicht möglich.{' '}
            <strong className="font-semibold">IOTA senden/empfangen</strong> kann trotzdem per Direkt-RPC
            funktionieren — neue Nachrichten erscheinen oft sofort nach dem Senden.{' '}
            <strong className="font-semibold">Telegram</strong> und Team-Sync brauchen die erreichbare Basis.
            Funk (LoRa) läuft parallel weiter.
          </p>
        </div>
      </div>
    ) : null

  const rpcLiveBanner =
    inboxFromCache !== true && inboxLiveSource === 'rpc' ? (
      <div className="p-3 pb-0">
        <div className="mx-auto max-w-3xl rounded-xl border border-emerald-500/35 bg-emerald-500/[0.08] px-4 py-2.5 text-emerald-950 dark:text-emerald-100">
          <p className="text-xs font-medium">
            Posteingang live per <strong className="font-semibold">Direkt-RPC</strong> (Fullnode) — Morgendrot-Basis ist
            für diesen Abruf optional.
          </p>
        </div>
      </div>
    ) : null

  if (inboxRows.length === 0) {
    if (rpcLiveBanner) return rpcLiveBanner
    if (cacheModeBanner) return cacheModeBanner
    if (loadErrorBanner) return loadErrorBanner
    if (visibilityHintBanner) return visibilityHintBanner
    if (basisUnreachable) {
      return (
        <div className="p-6">
          <div className="mx-auto max-w-lg rounded-xl border border-amber-500/40 bg-amber-500/[0.08] px-4 py-5 text-center dark:bg-amber-950/25">
            <p className="text-base font-semibold text-amber-950 dark:text-amber-100">{INBOX_BASIS_OFFLINE_HEADLINE}</p>
            <p className="mt-2 text-sm text-amber-900/90 dark:text-amber-100/90">
              Die Basis liefert derzeit keinen Status – vermutlich kein Netz zum Backend. Funk-Empfang kann trotzdem
              Nachrichten einblenden.
            </p>
          </div>
        </div>
      )
    }
    return (
      <div className="p-8 text-center">
        <MessageCircle className="mx-auto mb-3 h-12 w-12 text-muted-foreground/50" />
        <p className="text-muted-foreground">Noch keine Nachrichten</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Lokal leer (z. B. nach „Einsatz beenden“) — die Chain bleibt. „Aktualisieren“ lädt Mailbox/On-Chain erneut.
        </p>
      </div>
    )
  }

  return (
    <>
    {rpcLiveBanner}
    {cacheModeBanner}
    {loadErrorBanner}
    {visibilityHintBanner}
    <ul className={cn('p-3', chatLayout ? 'space-y-2' : 'space-y-3')}>
      {(() => {
        let lastChatDayKey = ''
        return inboxRows.map((row) => {
        if (row.kind === 'meshInbound') {
          return (
          <li
            key={`mesh-in-${row.id}`}
            className="rounded-xl border border-dashed border-sky-500/35 bg-sky-500/[0.06] p-3 shadow-sm dark:bg-sky-950/20"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-sky-800 dark:text-sky-200">
                  Funk · Empfang
                </p>
                {row.fromAddr ? (
                  <p className="font-mono text-[10px] text-muted-foreground">
                    {row.fromAddr.startsWith('0x')
                      ? `${row.fromAddr.slice(0, 8)}…${row.fromAddr.slice(-4)}`
                      : row.fromAddr}
                  </p>
                ) : null}
                {row.hint ? (
                  <p className="text-xs leading-snug text-sky-950/95 dark:text-sky-50/95">{row.hint}</p>
                ) : null}
                {row.error ? (
                  <p className="text-xs leading-snug text-red-800 dark:text-red-100/95">{row.error}</p>
                ) : null}
              </div>
              {onDismissMeshInboundBanner ? (
                <button
                  type="button"
                  onClick={() => onDismissMeshInboundBanner(row.id)}
                  className="shrink-0 rounded-md border border-border bg-background px-2 py-1 text-[10px] text-muted-foreground hover:text-foreground"
                >
                  OK
                </button>
              ) : null}
            </div>
          </li>
          )
        }
        if (row.kind === 'slide') {
          return (
          <li
            key={`slide-${row.key}`}
            className="rounded-xl border border-border bg-card/80 p-4 shadow-sm transition-colors hover:bg-accent/30"
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                Slideshow ·{' '}
                <span className="font-mono text-foreground">
                  {row.key.length > 24 ? `${row.key.slice(0, 24)}…` : row.key}
                </span>
              </span>
              <time
                className="text-xs tabular-nums text-muted-foreground"
                dateTime={isInboxTimestampKnown(row.sortTs) ? new Date(row.sortTs).toISOString() : undefined}
              >
                {formatInboxMessageTime(row.sortTs)}
              </time>
            </div>
            <SlideShowCrossfade frames={row.frames} />
            <p className="mt-2 text-[11px] text-muted-foreground">MORG_SLIDE_V1 · CSS-Überblendung</p>
          </li>
          )
        }
        {
          const dayKey = inboxMessageDayKey(row.msg.timestamp)
          const showDayHeading = chatLayout && dayKey !== lastChatDayKey
          if (showDayHeading) lastChatDayKey = dayKey
          const outgoingRowEarly = myAddress.trim() ? isMessageOutgoing(row.msg, myAddress) : false
          const fromLabelEarly = contactDisplayLabel(contactDirectory, row.msg.from)
          const senderLabel =
            fromLabelEarly ||
            (row.msg.from.startsWith('0x')
              ? `${row.msg.from.slice(0, 8)}…${row.msg.from.slice(-4)}`
              : row.msg.from)

          if (chatLayout) {
            const stableKey = inboxMessageRowStableKey(row.msg)
            return (
              <Fragment key={stableKey}>
                {showDayHeading ? (
                  <li className="list-none py-2 text-center" aria-hidden={false}>
                    <span className="inline-block rounded-full bg-muted/80 px-3 py-0.5 text-[10px] font-semibold text-muted-foreground">
                      {formatInboxDayHeading(row.msg.timestamp)}
                    </span>
                  </li>
                ) : null}
                <li
                  id={`inbox-msg-${stableKey}`}
                  className={cn(
                    'flex list-none gap-2',
                    outgoingRowEarly ? 'justify-end' : 'justify-start'
                  )}
                >
                  {!outgoingRowEarly ? (
                    <ContactAvatarThumb
                      address={row.msg.from}
                      fallbackLabel={senderLabel}
                      className="mt-0.5"
                    />
                  ) : null}
                  <div
                    className={cn(
                      'max-w-[min(100%,28rem)] rounded-2xl px-3 py-2 shadow-sm',
                      inboxChatBubbleTransportClass(row.msg, outgoingRowEarly)
                    )}
                  >
                    {chatShowSenderName && !outgoingRowEarly ? (
                      <p className="mb-0.5 text-[11px] font-semibold text-primary">{senderLabel}</p>
                    ) : null}
                    <ChatMessageBody
                      content={row.msg.content ?? ''}
                      inboxMessages={messages}
                      selfMessage={row.msg}
                      onSarqNakWire={onSarqNakWire}
                      hidePlainTextActions
                    />
                    <div className="mt-1 flex items-center justify-end gap-1">
                      <time
                        className="text-[10px] tabular-nums text-muted-foreground"
                        dateTime={
                          isInboxTimestampKnown(row.msg.timestamp)
                            ? new Date(row.msg.timestamp).toISOString()
                            : undefined
                        }
                      >
                        {isInboxTimestampKnown(row.msg.timestamp)
                          ? new Date(row.msg.timestamp).toLocaleTimeString('de-DE', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : formatInboxMessageTime(row.msg.timestamp)}
                      </time>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            className="inline-flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
                            aria-label="Aktionen für diese Nachricht"
                          >
                            <MoreHorizontal className="h-3.5 w-3.5" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-56">
                          <DropdownMenuItem
                            onClick={() => {
                              void navigator.clipboard.writeText(`${row.msg.content ?? ''}`).then(
                                () => toast.message('Inhalt kopiert.'),
                                () => toast.error('Kopieren fehlgeschlagen')
                              )
                            }}
                          >
                            <Copy className="mr-2 h-4 w-4" />
                            Inhalt kopieren
                          </DropdownMenuItem>
                          {canSpeakGermanText() && `${row.msg.content ?? ''}`.trim() ? (
                            <DropdownMenuItem
                              onClick={() => speakOrStopGermanText(`${row.msg.content ?? ''}`)}
                            >
                              <Volume2 className="mr-2 h-4 w-4" />
                              Vorlesen
                            </DropdownMenuItem>
                          ) : null}
                          <DropdownMenuItem
                            onClick={() => onHideInboxMessageLocal(row.msg.id)}
                          >
                            <MessageCircle className="mr-2 h-4 w-4 opacity-60" />
                            Lokal ausblenden
                          </DropdownMenuItem>
                          {onReplyToMessage ? (
                            <DropdownMenuItem onClick={() => onReplyToMessage(row.msg)}>
                              <Reply className="mr-2 h-4 w-4" />
                              Antworten
                            </DropdownMenuItem>
                          ) : null}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                  {outgoingRowEarly && myAddress.trim() ? (
                    <ContactAvatarThumb
                      address={myAddress}
                      fallbackLabel="Ich"
                      className="mt-0.5"
                    />
                  ) : null}
                </li>
              </Fragment>
            )
          }

          return (
          <li
            key={inboxMessageRowStableKey(row.msg)}
            id={`inbox-msg-${inboxMessageRowStableKey(row.msg)}`}
            className={cn(
              'rounded-xl border border-border bg-card/80 p-4 shadow-sm transition-colors hover:bg-accent/30',
              isPinnwandInboxMessage?.(row.msg) &&
                'border-l-4 border-l-orange-600 bg-orange-500/12 dark:bg-orange-500/15',
              isInboxMessageUnread?.(row.msg) &&
                !isPinnwandInboxMessage?.(row.msg) &&
                'border-l-4 border-l-red-500/80 bg-red-500/[0.04]',
              protokollMarkedIds.has(row.msg.id) && 'border-l-4 border-l-amber-500 bg-amber-500/[0.06]',
              pinnedPinnwandIds.has(row.msg.id) &&
                isPinnwandInboxMessage?.(row.msg) &&
                'ring-1 ring-orange-500/40',
              burnOnReadEnabled &&
                row.msg.chainPurgeable &&
                'border-orange-500/50 bg-orange-500/[0.07] ring-1 ring-orange-500/25'
            )}
          >
            {(() => {
              const fromLabel = contactDisplayLabel(contactDirectory, row.msg.from)
              const outgoingRow = myAddress.trim() ? isMessageOutgoing(row.msg, myAddress) : false
              const canAddContact =
                !!onAddSenderToContactBook &&
                !outgoingRow &&
                row.msg.from.startsWith('0x') &&
                row.msg.from.length >= 66
              const meshLike = isRowMeshLike(row.msg)
              const handoffParsed = parseHandoffZipWire(row.msg.content ?? '')
              const hasMorgMedia = (row.msg.content ?? '').includes('[[MORG_')
              return (
                <>
            <div className="mb-3 flex flex-wrap items-start justify-between gap-3 border-b border-border/60 pb-3">
              {inboxSelectMode && (
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 shrink-0 rounded border-border"
                  checked={selectedInboxIds.has(row.msg.id)}
                  onChange={() => toggleInboxSelection(row.msg.id)}
                  aria-label="Nachricht auswählen"
                />
              )}
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-0.5 rounded-md bg-muted/80 px-1.5 py-0.5" title="Kanal">
                    {(row.msg.transports?.length
                      ? row.msg.transports
                      : row.msg.source === 'mesh'
                        ? (['mesh'] as const)
                        : row.msg.source === 'telegram'
                          ? (['telegram'] as const)
                          : row.msg.source === 'mailbox'
                            ? (['internet'] as const)
                            : ([] as const)
                    ).flatMap((t) => {
                      const key = inboxTransportIconKey(String(t), row.msg.source)
                      if (!key) return []
                      const meta = messengerTransportMeta(key)
                      const Icon = meta.Icon
                      const label = meta.label
                      return [
                        <span
                          key={`${t}-${label}`}
                          className="inline-flex items-center text-muted-foreground"
                          title={label}
                          aria-label={label}
                        >
                          <Icon className="h-3.5 w-3.5" aria-hidden />
                        </span>,
                      ]
                    })}
                  </span>
                  {fromLabel ? (
                    <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                      {fromLabel}
                    </span>
                  ) : (
                    <span className="text-xs font-medium text-foreground">
                      {row.msg.from.startsWith('0x')
                        ? `${row.msg.from.slice(0, 8)}…${row.msg.from.slice(-4)}`
                        : row.msg.from}
                    </span>
                  )}
                  {isMeshVerifiedForAddress(row.msg.from) && (
                    <span
                      className="inline-flex items-center text-emerald-500"
                      title="Funk-Kontakt im Telefonbuch (kein Verschlüsselungs-Badge)"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                    </span>
                  )}
                  {(() => {
                    const content = `${row.msg.content ?? ''}`
                    if (isNftGateMessageWire(content)) {
                      const gateClass =
                        'inline-flex items-center gap-0.5 rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] font-medium text-violet-800 dark:text-violet-300'
                      const gateTitle =
                        'NFT-Gate-Wire (Schlüsselkarte). Klick: Liste nur Verschlüsselte. Senden stellst du im Composer (+ Zeitkapsel) ein.'
                      if (onApplyWireFilter) {
                        return (
                          <button
                            type="button"
                            className={cn(gateClass, 'hover:bg-violet-500/25')}
                            title={gateTitle}
                            onClick={() => onApplyWireFilter('encrypted')}
                          >
                            <Lock className="h-3 w-3" aria-hidden />
                            NFT-Gate
                          </button>
                        )
                      }
                      return (
                        <span className={gateClass} title={gateTitle}>
                          <Lock className="h-3 w-3" aria-hidden />
                          NFT-Gate
                        </span>
                      )
                    }
                    if (isPassphraseMessageWire(content)) {
                      const pwClass =
                        'inline-flex items-center gap-0.5 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-900 dark:text-amber-200'
                      const pwTitle =
                        'Passphrase-Nachricht (PWMSG). Klick: Liste nur Verschlüsselte. Senden stellst du im Composer (+ Passphrase) ein.'
                      if (onApplyWireFilter) {
                        return (
                          <button
                            type="button"
                            className={cn(pwClass, 'hover:bg-amber-500/25')}
                            title={pwTitle}
                            onClick={() => onApplyWireFilter('encrypted')}
                          >
                            <Lock className="h-3 w-3" aria-hidden />
                            PWMSG
                          </button>
                        )
                      }
                      return (
                        <span className={pwClass} title={pwTitle}>
                          <Lock className="h-3 w-3" aria-hidden />
                          PWMSG
                        </span>
                      )
                    }
                    if (row.msg.encrypted) {
                      const isRatchet = row.msg.innerEnc === 'ratchet_v3'
                      const encClass = isRatchet
                        ? 'inline-flex items-center gap-0.5 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-medium text-amber-950 dark:text-amber-100'
                        : 'inline-flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400'
                      const encTitle = isRatchet
                        ? 'Double Ratchet (Experiment) — innere Lage. Gerätegebunden; anderer PC braucht frische Session. Klick: nur Verschlüsselte.'
                        : 'Verschlüsselt empfangen/gesendet (Session Keys+). Klick: Liste nur Verschlüsselte. Senden stellst du im Composer ein.'
                      const encLabel = isRatchet ? 'Ratchet' : 'Verschlüsselt'
                      if (onApplyWireFilter) {
                        return (
                          <button
                            type="button"
                            className={cn(encClass, isRatchet ? 'hover:bg-amber-500/30' : 'hover:bg-emerald-500/25')}
                            title={encTitle}
                            onClick={() => onApplyWireFilter('encrypted')}
                          >
                            <Lock className="h-3 w-3" aria-hidden />
                            {encLabel}
                          </button>
                        )
                      }
                      return (
                        <span className={encClass} title={encTitle}>
                          <Lock className="h-3 w-3" aria-hidden />
                          {encLabel}
                        </span>
                      )
                    }
                    return null
                  })()}
                  {row.msg.chainPurgeable && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] font-medium text-violet-800 dark:text-violet-300">
                      {isStealthInboxMessage(row.msg)
                        ? 'Tarnmodus'
                        : isTeamBroadcastInboxMessage(row.msg)
                          ? 'Team-Broadcast'
                          : 'Mailbox'}
                    </span>
                  )}
                  {burnOnReadEnabled && row.msg.chainPurgeable && !isStealthInboxMessage(row.msg) ? (
                    <span
                      className="inline-flex items-center gap-0.5 rounded-full bg-orange-500/20 px-2 py-0.5 text-[10px] font-semibold text-orange-900 dark:text-orange-100"
                      title="Mailbox-Objekt — Nachrichten-⋯ → Von Chain löschen (Burn). Nicht lokal ausblenden."
                    >
                      Burnbar
                    </span>
                  ) : null}
                  {burnOnReadEnabled && !row.msg.chainPurgeable ? (
                    <span
                      className="inline-flex items-center gap-0.5 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
                      title={BURN_EVENT_NOT_PURGEABLE_HINT}
                    >
                      Nicht burnbar (Event)
                    </span>
                  ) : null}
                  <EinsatzInboxMessageBadges badges={getBadgesForMessage(row.msg)} />
                  {(() => {
                    const ex = resolveInboxMessageExplorerTarget(row.msg)
                    if (!ex) return null
                    /** Sichtbarer On-chain-Button (auch Testnet; TX oder Mailbox-Objekt). */
                    return (
                      <a
                        href={ex.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 rounded-full bg-cyan-500/15 px-2 py-0.5 text-[10px] font-medium text-cyan-900 hover:bg-cyan-500/25 dark:text-cyan-200"
                        title={
                          ex.kind === 'tx'
                            ? `Transaktion im ${ex.networkLabel}-Explorer öffnen`
                            : `Haupt-/Ziel-Postfach im ${ex.networkLabel}-Explorer öffnen`
                        }
                      >
                        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
                        {inboxExplorerBadgeLabel(ex)}
                      </a>
                    )
                  })()}
                  {protokollMarkedIds.has(row.msg.id) && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-900 dark:text-amber-100">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-600 dark:text-amber-300" aria-hidden />
                      Protokoll
                    </span>
                  )}
                  {pinnedPinnwandIds.has(row.msg.id) && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-900 dark:text-sky-100">
                      <Pin className="h-3 w-3 text-sky-600 dark:text-sky-300" aria-hidden />
                      Angeheftet
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <time
                    className="tabular-nums"
                    dateTime={
                      isInboxTimestampKnown(row.msg.timestamp)
                        ? new Date(row.msg.timestamp).toISOString()
                        : undefined
                    }
                  >
                    {formatInboxMessageTime(row.msg.timestamp)}
                  </time>
                  {myAddress.trim() ? (
                    onApplyDirectionFilter ? (
                      <button
                        type="button"
                        className={cn(
                          'rounded-md px-2 py-0.5 font-medium hover:opacity-90',
                          isMessageOutgoing(row.msg, myAddress)
                            ? 'bg-sky-500/15 text-sky-800 dark:text-sky-200'
                            : 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
                        )}
                        title="Liste filtern: nur diese Richtung"
                        onClick={() =>
                          onApplyDirectionFilter(
                            isMessageOutgoing(row.msg, myAddress) ? 'out' : 'in'
                          )
                        }
                      >
                        {isMessageOutgoing(row.msg, myAddress) ? 'Ausgang' : 'Eingang'}
                      </button>
                    ) : (
                      <span
                        className={cn(
                          'rounded-md px-2 py-0.5 font-medium',
                          isMessageOutgoing(row.msg, myAddress)
                            ? 'bg-sky-500/15 text-sky-800 dark:text-sky-200'
                            : 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
                        )}
                      >
                        {isMessageOutgoing(row.msg, myAddress) ? 'Ausgang' : 'Eingang'}
                      </span>
                    )
                  ) : null}
                  {row.msg.recipient ? (
                    <span className="rounded-md bg-muted px-2 py-0.5 font-medium text-foreground/80">
                      {myAddress && addressMatchesIdentity(row.msg.recipient, myAddress)
                        ? 'An mich'
                        : formatTelegramOutboundRecipientLine(
                            telegramOutboundCounterpartyKeys(row.msg)
                          ) ??
                          `An ${row.msg.recipient.slice(0, 8)}…${row.msg.recipient.slice(-4)}`}
                    </span>
                  ) : null}
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                {handoffParsed ? (
                  <button
                    type="button"
                    onClick={() =>
                      queueHandoffZipFromInbox(handoffParsed.zipBytes, handoffParsed.meta)
                    }
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-600/40 bg-amber-500/10 px-2.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-500/20 dark:text-amber-100"
                    title="Handoff-ZIP übernehmen → Einstellungen → Handoff importieren"
                  >
                    <Inbox className="h-3.5 w-3.5" aria-hidden />
                    Handoff übernehmen
                  </button>
                ) : null}
                {onReplyToMessage ? (
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => onReplyToMessage(row.msg)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-primary/35 bg-primary/10 px-2.5 text-[11px] font-semibold text-primary hover:bg-primary/20 disabled:opacity-50"
                    title="Antworten — Kanal und Sendepfad werden übernommen"
                  >
                    <Reply className="h-3.5 w-3.5" aria-hidden />
                    Antworten
                  </button>
                ) : null}
                <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                    aria-label="Aktionen für diese Nachricht"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  {/*
                    Operativ pro Zeile. Nicht hier: Kopieren/Vorlesen (unter dem Text),
                    Hash/Medien/.morg-pkg (Optionen), Massenaktionen (Auswahl).
                  */}
                  {(() => {
                    const ex = resolveInboxMessageExplorerTarget(row.msg)
                    if (!ex) return null
                    return (
                      <DropdownMenuItem
                        onSelect={() => {
                          window.open(ex.href, '_blank', 'noopener,noreferrer')
                        }}
                        title={
                          ex.kind === 'tx'
                            ? 'Send-TX im Explorer'
                            : 'Postfach-Objekt im Explorer (ohne einzelne TX)'
                        }
                      >
                        <ExternalLink className="mr-2 h-4 w-4" />
                        {ex.kind === 'tx' ? 'Im Explorer (TX)…' : 'Postfach im Explorer…'}
                      </DropdownMenuItem>
                    )
                  })()}
                  <DropdownMenuItem
                    disabled={!canAddContact}
                    title={
                      canAddContact
                        ? undefined
                        : 'Nur bei eingehenden Zeilen mit gültiger 0x-Absenderadresse (nicht eigene Ausgänge).'
                    }
                    onSelect={() => {
                      if (!canAddContact || !onAddSenderToContactBook) return
                      void onAddSenderToContactBook(row.msg.from)
                    }}
                  >
                    <UserPlus className="mr-2 h-4 w-4" />
                    Ins Telefonbuch
                  </DropdownMenuItem>
                  {showPinnwandPinActions && onTogglePinnedPinnwand ? (
                    <DropdownMenuItem onSelect={() => onTogglePinnedPinnwand(row.msg.id)}>
                      <Pin
                        className={cn(
                          'mr-2 h-4 w-4',
                          pinnedPinnwandIds.has(row.msg.id) ? 'text-sky-600 dark:text-sky-300' : ''
                        )}
                      />
                      {pinnedPinnwandIds.has(row.msg.id) ? 'Anheftung lösen' : 'An Pinnwand anheften'}
                    </DropdownMenuItem>
                  ) : null}
                  <DropdownMenuItem onSelect={() => toggleProtokollMark(row.msg.id)}>
                    <Star
                      className={cn(
                        'mr-2 h-4 w-4',
                        protokollMarkedIds.has(row.msg.id) ? 'fill-amber-400 text-amber-500' : ''
                      )}
                    />
                    {protokollMarkedIds.has(row.msg.id)
                      ? 'Protokoll-Markierung entfernen'
                      : 'Für Protokoll markieren'}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={!onForwardMessage}
                    title={
                      onForwardMessage ? undefined : 'Weiterleiten hier nicht verfügbar.'
                    }
                    onSelect={() => onForwardMessage?.(row.msg, true)}
                  >
                    <Forward className="mr-2 h-4 w-4" />
                    Weiterleiten (mit Absenderzeile)
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={!onForwardMessage}
                    title={
                      onForwardMessage ? undefined : 'Weiterleiten hier nicht verfügbar.'
                    }
                    onSelect={() => onForwardMessage?.(row.msg, false)}
                  >
                    <Forward className="mr-2 h-4 w-4" />
                    Weiterleiten (ohne Absenderadresse)
                  </DropdownMenuItem>
                  {meshLike ? (
                    <>
                      <DropdownMenuItem
                        title="R1-Kurier: Text und 0x-Adressen aus dieser Funk-Zeile vorfüllen."
                        onSelect={() =>
                          openR1CourierDialogFromPrefill(
                            buildR1CourierPrefillFromMessage(row.msg, myAddress)
                          )
                        }
                      >
                        <Package className="mr-2 h-4 w-4 opacity-80" />
                        Paket teilen
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        title="Protokoll-Hash-Verankerung: nur diese Nachrichten-ID."
                        onSelect={() =>
                          openProtokollAnchorDialogFromPrefill({
                            messageIds: [row.msg.id],
                            variant: 'hash',
                          })
                        }
                      >
                        <Link2 className="mr-2 h-4 w-4 opacity-80" />
                        Paket in den Tangle schreiben
                      </DropdownMenuItem>
                    </>
                  ) : null}
                  {/* Flat — kein Submenü (öffnet am rechten Rand / Touch oft nicht). */}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={() => downloadSneakernetPackage(row.msg)}
                    title="Snapshot mit Meta (Absender/Zeit/Transports). Kein ECDH."
                  >
                    <Download className="mr-2 h-4 w-4" />
                    Export JSON (Snapshot)…
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => downloadInboxMessagePlainText(row.msg)}
                    title="Nur der angezeigte Inhalt als .txt"
                  >
                    <Download className="mr-2 h-4 w-4" />
                    Export Text (.txt)…
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={!hasMorgMedia}
                    title={
                      hasMorgMedia
                        ? 'Dekodierbare MORG-Medien speichern (S-ARQ: alle Segmente derselben msgId)'
                        : 'Keine MORG-Medien-Marker in dieser Zeile. Galerie → Optionen → Export.'
                    }
                    onSelect={() => {
                      if (!hasMorgMedia) return
                      /** S-ARQ: Leader-Zeile allein hat nur 1 Segment — Geschwister mit gleicher msgId mitgeben. */
                      const raw = row.msg.content ?? ''
                      const msgIdMatch = /msgId=([a-f0-9]{8})/i.exec(raw)
                      const msgId = msgIdMatch?.[1]?.toLowerCase()
                      const from = (row.msg.from ?? '').trim().toLowerCase()
                      const bundle =
                        msgId && raw.includes('MORG_SEG_V1')
                          ? messages.filter((m) => {
                              const c = m.content ?? ''
                              if (!c.includes(msgId)) return false
                              if (!c.includes('MORG_SEG_V1') && !c.includes('MORG_LUMA') && !c.includes('MORG_CHROMA')) {
                                return m.id === row.msg.id
                              }
                              return (m.from ?? '').trim().toLowerCase() === from || m.id === row.msg.id
                            })
                          : [row.msg]
                      void downloadMorgMediaFilesDirect(bundle.length ? bundle : [row.msg]).then((r) => {
                        if (r.count === 0) {
                          toast.message(
                            'Keine dekodierbaren Medien — S-ARQ-Bild ggf. noch unvollständig (Lücken).'
                          )
                          return
                        }
                        toast.success(`${r.count} Datei(en) gespeichert.`)
                      })
                    }}
                  >
                    <Download className="mr-2 h-4 w-4" />
                    Medien speichern…
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={() => onHideInboxMessageLocal(row.msg.id)}
                    title="Nur in dieser App aus der Liste nehmen — Chain unverändert."
                  >
                    <MessageCircle className="mr-2 h-4 w-4 opacity-60" />
                    Lokal ausblenden
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={!row.msg.chainPurgeable}
                    data-testid={
                      isStealthInboxMessage(row.msg) ? 'stealth-purge-chain-menu' : undefined
                    }
                    title={
                      (isStealthInboxMessage(row.msg) ? stealthPurgeHint(row.msg) : null) ??
                      teamBroadcastPurgeHint(row.msg, myAddress) ??
                      (row.msg.chainPurgeable
                        ? 'Mailbox-Eintrag löschen: Sender oder Empfänger. Explorer behält Send-TX. Events sind nicht löschbar.'
                        : 'Nur Mailbox-/Tarnmodus-Einträge — Event-Pfad („Nur Wallet-Adresse“) nicht.')
                    }
                    onSelect={() => {
                      void onPurgeInboxMessageChain(row.msg)
                    }}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Von Chain löschen
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              </div>
            </div>
            <ChatMessageBody
              content={row.msg.content ?? ''}
              inboxMessages={messages}
              selfMessage={row.msg}
              onSarqNakWire={onSarqNakWire}
            />
            {burnOnReadEnabled && row.msg.chainPurgeable && !isStealthInboxMessage(row.msg) ? (
              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-orange-500/35 bg-orange-500/10 px-3 py-2">
                <span className="text-[11px] text-orange-950 dark:text-orange-100">
                  Burnbar — nur Sender/Empfänger (Team: Sender). „Lokal ausblenden“ nur UI.
                  {isMessageOutgoing(row.msg, myAddress) ? ' (Ausgang — du darfst burnen.)' : ''}
                </span>
                <button
                  type="button"
                  disabled={sending}
                  className="rounded-md border border-orange-600/50 bg-background px-2.5 py-1 text-[11px] font-semibold text-orange-800 hover:bg-orange-500/15 disabled:opacity-50 dark:text-orange-200"
                  onClick={() => {
                    void onPurgeInboxMessageChain(row.msg)
                  }}
                >
                  Jetzt burnen
                </button>
              </div>
            ) : null}
            {burnOnReadEnabled && !row.msg.chainPurgeable ? (
              <p className="mt-2 text-[10px] text-muted-foreground">{BURN_EVENT_NOT_PURGEABLE_HINT}</p>
            ) : null}
                </>
              )
            })()}
          </li>
          )
        }
        })
      })()}
    </ul>
      {loadMoreInbox && (inboxHasMore || messages.length > 0) ? (
        <div className="border-t border-border/70 p-3 flex justify-center">
          <button
            type="button"
            disabled={loadingMore || !inboxHasMore}
            onClick={loadMoreInbox}
            title={
              inboxHasMore
                ? undefined
                : 'Keine weiteren Chain-Seiten mehr (letzter Versuch war leer). Aktualisieren zum Zurücksetzen.'
            }
            className="rounded-lg border border-border bg-muted/40 px-4 py-2 text-sm text-foreground transition-colors hover:bg-muted disabled:opacity-60"
          >
            {loadingMore
              ? 'Lade ältere Nachrichten…'
              : inboxHasMore
                ? 'Weitere Nachrichten laden'
                : 'Keine älteren Chain-Nachrichten'}
          </button>
        </div>
      ) : null}
    </>
  )
}
