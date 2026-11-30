'use client'

import { useMemo, useState, useEffect } from 'react'
import { BookUser, Check, Megaphone, MessageCircle, MoreVertical, Plus, Settings2, User, Users } from 'lucide-react'
import { ContactAvatarThumb } from '@/frontend/components/contact-avatar-thumb'
import { SidebarSlotAvatarDialog } from '@/frontend/components/sidebar-slot-avatar-dialog'
import {
  AVATAR_SLOT_INBOX_ALL,
  AVATAR_SLOT_PINNWAND,
  AVATAR_SLOT_TG_ALARM,
  avatarKeyForGroup,
  normalizeAvatarKey,
} from '@/frontend/lib/contact-avatar-local-store'
import { cn } from '@/lib/utils'
import type { ContactMeshEntryClient } from '@/frontend/lib/api'
import type { InboxPartnerOption } from '@/frontend/components/chat-view-inbox-partner-strip'
import {
  buildConversationSidebarContacts,
  buildConversationSidebarGroups,
  buildConversationSidebarPinnwand,
  buildConversationSidebarTelegramAlarm,
  type ConversationSidebarItem,
} from '@/frontend/lib/conversation-sidebar-items'
import {
  readTelegramAlarmGroupMembership,
  TELEGRAM_ALARM_GROUP_JOIN_CHANGED_EVENT,
} from '@/frontend/lib/telegram-alarm-group-prefs'
import {
  readContactFavorites,
  readContactLastContacted,
  readHiddenContacts,
  CONTACT_PHONEBOOK_META_CHANGED_EVENT,
} from '@/frontend/lib/contact-phonebook-meta-store'
import { readMessengerGroups } from '@/frontend/lib/messenger-group-store'
import {
  contactHandshakeBadgeKind,
  resolveContactHandshakeStatus,
  type ContactHandshakeBadgeKind,
} from '@/frontend/lib/contact-handshake-ui'
import { ContactHandshakeBadge } from '@/frontend/components/contact-handshake-badge'
import type { PendingHandshakeOffer, OutgoingHandshakeOffer } from '@/frontend/lib/api/package-connect'
import type { ActiveSendPath } from '@/frontend/lib/messenger-channel-send-path'
import {
  collectContactsForSendPath,
  sidebarAllSubtitleForSendPath,
} from '@/frontend/lib/contact-send-path'
import {
  contactSidebarSendPathFilter,
  showChainSidebarExtrasOnSendPath,
  showTelegramAlarmOnSendPath,
} from '@/frontend/lib/send-path-inbox-source-filter'
import { ChatViewSelfProfileDialog } from '@/frontend/components/chat-view-self-profile-dialog'
import { resolveSelfDisplayName } from '@/frontend/lib/contact-display'
import type { ChatViewMyWalletIdInlineProps } from '@/frontend/components/chat-view-my-wallet-id-inline'

export type ChatViewContactSidebarProps = {
  directory: Record<string, ContactMeshEntryClient>
  partnerOptions: readonly InboxPartnerOption[]
  activePartnerKey: string | null
  activeGroupId: string | null
  activeTelegramAlarmSelected?: boolean
  activePinnwandSelected?: boolean
  pinnwandLabel?: string
  pinnwandUnreadCount?: number
  onSelectPinnwand?: () => void
  showAllActive: boolean
  onSelectAll: () => void
  /** Freie 0x-Adresse — wie „Verwalten“ neben Gruppen. */
  onWriteUnknownAddress?: () => void
  onSelectSelf?: () => void
  activeSelfSelected?: boolean
  onSelectContact: (address: string) => void
  /**
   * Mehrere Empfänger (IOTA/Telegram): + am Kontakt — nicht der normale Klick (der bleibt 1:1).
   * `inRecipient` = bereits in der Composer-Komma-Liste.
   */
  onToggleRecipientContact?: (address: string) => void
  recipientComposerKeys?: ReadonlySet<string>
  onSelectGroup: (groupId: string) => void
  onSelectTelegramAlarmGroup?: () => void
  onOpenGroupSettings?: () => void
  onOpenContactDetail: (address: string, entry?: ContactMeshEntryClient) => void
  onOpenPhonebook?: () => void
  searchQuery?: string
  activeSendPath?: ActiveSendPath
  /** Sendepfad IOTA: Telegram-Alarmgruppe in der Sidebar ausblenden. */
  iotaPathFocus?: boolean
  connectedAddresses?: readonly string[]
  incomingHandshakeOffers?: readonly PendingHandshakeOffer[]
  outgoingHandshakeOffers?: readonly OutgoingHandshakeOffer[]
  selfProfile?: ChatViewMyWalletIdInlineProps & {
    packageId?: string
    onOpenIotaSettings?: () => void
  }
  /** Eigene Adresse — aus Direktchats filtern (kein zweites „Ich“). */
  myAddress?: string
  className?: string
  /** Native Handy: keine Mindesthöhe — Parent scrollt. */
  compactNative?: boolean
}

function SidebarRow(p: {
  title: string
  subtitle?: string
  active: boolean
  unreadCount?: number
  handshakeBadge?: ContactHandshakeBadgeKind
  icon?: React.ReactNode
  /** Wallet oder Slot-Key → lokales Profilbild; sonst icon/Buchstabe. */
  avatarKey?: string
  /** @deprecated use avatarKey */
  avatarAddress?: string
  onClick: () => void
  onToggleRecipient?: () => void
  recipientSelected?: boolean
  onOpenMore?: () => void
  moreLabel?: string
}) {
  const avatarResolved = normalizeAvatarKey((p.avatarKey ?? p.avatarAddress ?? '').trim())
  return (
    <div
      className={cn(
        'flex w-full items-stretch gap-0.5 rounded-xl',
        p.active ? 'bg-primary/15 text-foreground' : 'text-foreground'
      )}
    >
      <button
        type="button"
        onClick={p.onClick}
        className={cn(
          'flex min-w-0 flex-1 items-start gap-3 rounded-xl px-3 py-3 text-left transition-colors',
          p.active ? '' : 'hover:bg-muted/60'
        )}
      >
        {avatarResolved ? (
          <ContactAvatarThumb
            avatarKey={avatarResolved}
            fallbackLabel={p.title}
            className="mt-0.5 h-10 w-10"
          />
        ) : p.icon ? (
          <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted/60 text-muted-foreground">
            {p.icon}
          </span>
        ) : (
          <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted/50 text-sm font-semibold uppercase text-muted-foreground">
            {p.title.slice(0, 1)}
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold">{p.title}</span>
            {p.handshakeBadge ? <ContactHandshakeBadge kind={p.handshakeBadge} compact /> : null}
            {(p.unreadCount ?? 0) > 0 ? (
              <span className="ml-auto inline-flex min-w-[1.25rem] shrink-0 items-center justify-center rounded-full bg-emerald-600 px-1 text-[10px] font-bold leading-4 text-white">
                {p.unreadCount! > 99 ? '99+' : p.unreadCount}
              </span>
            ) : null}
          </span>
          {p.subtitle ? (
            <span className="mt-0.5 block truncate text-[10px] text-muted-foreground">{p.subtitle}</span>
          ) : null}
        </span>
      </button>
      {p.onToggleRecipient ? (
        <button
          type="button"
          className={cn(
            'my-1 flex w-9 shrink-0 items-center justify-center rounded-lg',
            p.recipientSelected
              ? 'bg-primary/20 text-foreground'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground'
          )}
          title={
            p.recipientSelected
              ? 'Aus Empfänger-Liste entfernen'
              : 'Zum Empfänger hinzufügen (mehrere möglich)'
          }
          aria-label={
            p.recipientSelected
              ? 'Aus Empfänger-Liste entfernen'
              : 'Zum Empfänger hinzufügen'
          }
          aria-pressed={p.recipientSelected === true}
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            p.onToggleRecipient?.()
          }}
        >
          {p.recipientSelected ? (
            <Check className="h-4 w-4" aria-hidden />
          ) : (
            <Plus className="h-4 w-4" aria-hidden />
          )}
        </button>
      ) : null}
      {p.onOpenMore ? (
        <button
          type="button"
          className="my-1 mr-1 flex w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
          title={p.moreLabel ?? 'Mehr'}
          aria-label={p.moreLabel ?? 'Mehr'}
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            p.onOpenMore?.()
          }}
        >
          <MoreVertical className="h-4 w-4" aria-hidden />
        </button>
      ) : null}
    </div>
  )
}

export function ChatViewContactSidebar(p: ChatViewContactSidebarProps) {
  const [selfProfileOpen, setSelfProfileOpen] = useState(false)
  const [slotAvatar, setSlotAvatar] = useState<{ key: string; title: string } | null>(null)
  const [joinMetaTick, setJoinMetaTick] = useState(0)
  const [phonebookMetaTick, setPhonebookMetaTick] = useState(0)
  const favorites = useMemo(() => readContactFavorites(), [phonebookMetaTick])
  const lastContacted = useMemo(() => readContactLastContacted(), [phonebookMetaTick])
  const hidden = useMemo(() => readHiddenContacts(), [phonebookMetaTick])

  useEffect(() => {
    const sync = () => setJoinMetaTick((n) => n + 1)
    window.addEventListener(TELEGRAM_ALARM_GROUP_JOIN_CHANGED_EVENT, sync)
    return () => window.removeEventListener(TELEGRAM_ALARM_GROUP_JOIN_CHANGED_EVENT, sync)
  }, [])

  useEffect(() => {
    const sync = () => setPhonebookMetaTick((n) => n + 1)
    window.addEventListener(CONTACT_PHONEBOOK_META_CHANGED_EVENT, sync)
    return () => window.removeEventListener(CONTACT_PHONEBOOK_META_CHANGED_EVENT, sync)
  }, [])

  const sidebarPathFilter = useMemo(
    () =>
      contactSidebarSendPathFilter({
        activeSendPath: p.activeSendPath ?? 'internet',
        iotaPathFocus: p.iotaPathFocus,
      }),
    [p.activeSendPath, p.iotaPathFocus]
  )

  const contacts = useMemo(
    () =>
      buildConversationSidebarContacts({
        directory: p.directory,
        partnerOptions: p.partnerOptions,
        favorites,
        lastContacted,
        hidden,
        sendPath: sidebarPathFilter,
        excludeAddress: p.myAddress ?? p.selfProfile?.myAddressLine,
      }),
    [
      p.directory,
      p.partnerOptions,
      favorites,
      lastContacted,
      hidden,
      sidebarPathFilter,
      p.myAddress,
      p.selfProfile?.myAddressLine,
    ]
  )

  const sendPathContactCount = useMemo(
    () =>
      sidebarPathFilter
        ? collectContactsForSendPath({
            directory: p.directory,
            partnerOptions: p.partnerOptions,
            path: sidebarPathFilter,
            hidden,
          }).length
        : Object.keys(p.directory).length,
    [p.directory, p.partnerOptions, sidebarPathFilter, hidden]
  )

  const showChainExtras = showChainSidebarExtrasOnSendPath({
    activeSendPath: p.activeSendPath ?? 'internet',
    iotaPathFocus: p.iotaPathFocus,
  })
  const groups = useMemo(
    () => (showChainExtras ? buildConversationSidebarGroups(readMessengerGroups()) : []),
    [showChainExtras, phonebookMetaTick]
  )
  const telegramAlarm = useMemo(
    () => buildConversationSidebarTelegramAlarm(readTelegramAlarmGroupMembership()),
    [joinMetaTick]
  )

  const selfSubtitle = 'Profil & QR'
  const selfDisplayName = resolveSelfDisplayName(
    p.directory,
    p.myAddress ?? p.selfProfile?.myAddressLine
  )

  const q = (p.searchQuery ?? '').trim().toLowerCase()
  const filterItem = (item: ConversationSidebarItem) => {
    if (!q) return true
    if (item.kind === 'group') {
      return item.displayName.toLowerCase().includes(q)
    }
    if (item.kind === 'telegram-alarm' || item.kind === 'pinnwand') {
      return item.displayName.toLowerCase().includes(q) || item.subtitle.toLowerCase().includes(q)
    }
    return (
      item.displayName.toLowerCase().includes(q) ||
      item.address.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q)
    )
  }

  const showPinnwandRow = Boolean(p.onSelectPinnwand && p.pinnwandLabel?.trim())
  const pinnwandItem = useMemo(
    () =>
      showPinnwandRow
        ? buildConversationSidebarPinnwand({
            label: p.pinnwandLabel!.trim(),
            unreadCount: p.pinnwandUnreadCount ?? 0,
          })
        : null,
    [showPinnwandRow, p.pinnwandLabel, p.pinnwandUnreadCount]
  )
  const showPinnwandSection = pinnwandItem && (!q || filterItem(pinnwandItem))

  const filteredContacts = contacts.filter(filterItem)
  const filteredGroups = groups.filter(filterItem)
  const showTelegramAlarm =
    showTelegramAlarmOnSendPath({
      activeSendPath: p.activeSendPath ?? 'internet',
      iotaPathFocus: p.iotaPathFocus,
    }) &&
    telegramAlarm &&
    (!q || filterItem(telegramAlarm))
  /** Immer sichtbar — sonst findet man „Gruppe verwalten“ nur per Doppelklick (Handy: kaum). */
  /** Immer sichtbar (auch leer), damit „Verwalten“ / Team-Key auffindbar bleibt. */
  const showGroupsSection = !q || filteredGroups.length > 0 || Boolean(showTelegramAlarm) || Boolean(p.onOpenGroupSettings)
  const showSelfRow =
    p.selfProfile &&
    (!q ||
      q === 'ich' ||
      'ich'.startsWith(q) ||
      selfDisplayName.toLowerCase().includes(q) ||
      selfSubtitle.toLowerCase().includes(q))

  const openSelfProfile = () => setSelfProfileOpen(true)

  const handleSelectSelf = () => {
    p.onSelectSelf?.()
  }

  const handshakeKindFor = (address: string): ContactHandshakeBadgeKind => {
    const status = resolveContactHandshakeStatus({
      address,
      connectedAddresses: p.connectedAddresses ?? [],
      incomingOffers: p.incomingHandshakeOffers,
      outgoingOffers: p.outgoingHandshakeOffers,
    })
    return contactHandshakeBadgeKind(status)
  }

  return (
    <>
      <aside
        className={cn(
          'flex flex-col overflow-hidden rounded-xl border border-border bg-card/40',
          /* Höhe vom Parent (feste Thread-Spalte); Native: Parent scrollt. */
          p.compactNative ? 'min-h-0' : 'h-full min-h-0',
          p.className
        )}
        aria-label="Konversationen"
      >
        <div className="border-b border-border px-3 py-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-foreground">Chats</h2>
            {p.onOpenPhonebook ? (
              <button
                type="button"
                onClick={p.onOpenPhonebook}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-muted/50 px-2.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
                title="Telefonbuch — Kontakte anlegen, bearbeiten, importieren"
              >
                <BookUser className="h-4 w-4 shrink-0" aria-hidden />
                Telefonbuch
              </button>
            ) : null}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
          {showSelfRow ? (
            <SidebarRow
              title={selfDisplayName}
              subtitle={selfSubtitle}
              active={p.activeSelfSelected === true}
              avatarKey={(p.myAddress ?? p.selfProfile?.myAddressLine ?? '').trim()}
              icon={<User className="h-5 w-5" />}
              onClick={handleSelectSelf}
              onOpenMore={() => {
                const me = (p.myAddress ?? '').trim()
                // Gleiches Detail-Sheet wie bei Kontakten (nicht separates Profil-Layout).
                if (me && /^0x[a-fA-F0-9]{64}$/i.test(me)) {
                  p.onOpenContactDetail(me)
                  return
                }
                openSelfProfile()
              }}
              moreLabel={`Mehr zu ${selfDisplayName}`}
            />
          ) : null}

          {showPinnwandSection && pinnwandItem ? (
            <section className="mt-2">
              <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Kanäle
              </p>
              <SidebarRow
                key={pinnwandItem.key}
                title={pinnwandItem.displayName}
                subtitle={pinnwandItem.subtitle}
                active={p.activePinnwandSelected === true}
                unreadCount={pinnwandItem.unreadCount}
                avatarKey={AVATAR_SLOT_PINNWAND}
                icon={<Megaphone className="h-4 w-4" />}
                onClick={() => p.onSelectPinnwand?.()}
                onOpenMore={() =>
                  setSlotAvatar({ key: AVATAR_SLOT_PINNWAND, title: pinnwandItem.displayName })
                }
                moreLabel={`Bild für ${pinnwandItem.displayName}`}
              />
            </section>
          ) : null}

          {showGroupsSection ? (
            <section className="mt-2">
              <div className="flex items-center justify-between gap-2 px-2 pb-1">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Gruppen
                </p>
                {p.onOpenGroupSettings ? (
                  <button
                    type="button"
                    onClick={() => p.onOpenGroupSettings?.()}
                    className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-0.5 text-[10px] font-semibold text-foreground hover:bg-muted"
                    title="Gruppe anlegen · Team-Postfach · Geheimnis"
                  >
                    <Settings2 className="h-3 w-3" aria-hidden />
                    Verwalten
                  </button>
                ) : null}
              </div>
              {showTelegramAlarm && telegramAlarm ? (
                <SidebarRow
                  key={telegramAlarm.key}
                  title={telegramAlarm.displayName}
                  subtitle={telegramAlarm.subtitle}
                  active={p.activeTelegramAlarmSelected === true}
                  avatarKey={AVATAR_SLOT_TG_ALARM}
                  icon={<MessageCircle className="h-4 w-4" />}
                  onClick={() => p.onSelectTelegramAlarmGroup?.()}
                  onOpenMore={() =>
                    setSlotAvatar({
                      key: AVATAR_SLOT_TG_ALARM,
                      title: telegramAlarm.displayName,
                    })
                  }
                  moreLabel={`Bild für ${telegramAlarm.displayName}`}
                />
              ) : null}
              {filteredGroups.length === 0 && !showTelegramAlarm ? (
                <p className="px-2 py-2 text-[11px] text-muted-foreground">
                  Noch keine Gruppe — <span className="font-medium text-foreground">Verwalten</span> tippen.
                </p>
              ) : null}
              {filteredGroups.map((g) => {
                const gKey = avatarKeyForGroup(g.groupId)
                return (
                <SidebarRow
                  key={g.key}
                  title={g.displayName}
                  subtitle={`${g.memberCount} Mitglieder`}
                  active={p.activeGroupId === g.groupId}
                  avatarKey={gKey}
                  icon={<Users className="h-4 w-4" />}
                  onClick={() => p.onSelectGroup(g.groupId)}
                  onOpenMore={() =>
                    setSlotAvatar({ key: gKey, title: g.displayName })
                  }
                  moreLabel={`Bild für „${g.displayName}“`}
                />
                )
              })}
            </section>
          ) : null}

          <section className="mt-2">
            <div className="flex items-center justify-between gap-2 px-2 pb-1">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Direktchats
              </p>
              {p.onWriteUnknownAddress ? (
                <button
                  type="button"
                  onClick={() => p.onWriteUnknownAddress?.()}
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-0.5 text-[10px] font-semibold text-foreground hover:bg-muted"
                  title="Unbekannte Wallet: 0x-Adresse tippen (ohne Telefonbuch)"
                >
                  <Plus className="h-3 w-3" aria-hidden />
                  Adresse…
                </button>
              ) : null}
            </div>
            <SidebarRow
              title="Alle"
              subtitle={
                sidebarPathFilter
                  ? sidebarAllSubtitleForSendPath(sidebarPathFilter, sendPathContactCount)
                  : sendPathContactCount > 0
                    ? `${sendPathContactCount} Kontakte`
                    : 'Posteingang Alle'
              }
              active={p.showAllActive}
              avatarKey={AVATAR_SLOT_INBOX_ALL}
              onClick={p.onSelectAll}
              onOpenMore={() => setSlotAvatar({ key: AVATAR_SLOT_INBOX_ALL, title: 'Alle' })}
              moreLabel="Bild für Alle"
            />
            {filteredContacts.length === 0 ? (
              <p className="px-2 py-4 text-xs text-muted-foreground">
                {sidebarPathFilter
                  ? 'Keine Kontakte für diesen Sendepfad — oben „Telefonbuch“ öffnen.'
                  : 'Noch keine Direktchats — oben „Telefonbuch“ und anlegen.'}
              </p>
            ) : (
              filteredContacts.map((c) => {
                const recvKey = c.address.trim().toLowerCase()
                const inRecipient = p.recipientComposerKeys?.has(recvKey) === true
                const canToggleRecipient =
                  Boolean(p.onToggleRecipientContact) &&
                  (sidebarPathFilter === 'internet' || sidebarPathFilter === 'telegram')
                return (
                <SidebarRow
                  key={c.key}
                  title={c.displayName}
                  subtitle={undefined}
                  active={p.activePartnerKey != null && p.activePartnerKey.toLowerCase() === c.address.toLowerCase()}
                  unreadCount={c.unreadCount}
                  handshakeBadge={handshakeKindFor(c.address)}
                  avatarKey={c.address}
                  onClick={() => p.onSelectContact(c.address)}
                  onToggleRecipient={
                    canToggleRecipient ? () => p.onToggleRecipientContact?.(c.address) : undefined
                  }
                  recipientSelected={inRecipient}
                  onOpenMore={() => p.onOpenContactDetail(c.address, c.entry)}
                  moreLabel={`Mehr zu ${c.displayName}`}
                />
                )
              })
            )}
          </section>
        </div>

      </aside>

      <SidebarSlotAvatarDialog
        open={slotAvatar != null}
        onOpenChange={(open) => {
          if (!open) setSlotAvatar(null)
        }}
        avatarKey={slotAvatar?.key ?? AVATAR_SLOT_INBOX_ALL}
        title={slotAvatar?.title ?? ''}
      />

      {p.selfProfile ? (
        <ChatViewSelfProfileDialog
          {...p.selfProfile}
          open={selfProfileOpen}
          onOpenChange={setSelfProfileOpen}
          packageId={p.selfProfile.packageId}
          onOpenIotaSettings={p.selfProfile.onOpenIotaSettings}
        />
      ) : null}
    </>
  )
}
