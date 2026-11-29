'use client'

/**
 * Lokaler Posteingang: ausblenden, Protokoll-Stern, Mehrfachauswahl, Chain-Purge (einzeln/bulk).
 * Aus use-chat-view-core ausgelagert (Phase A).
 */

import { useState, useEffect, useCallback, useMemo } from 'react'
import type { ApiStatus, ContactMeshEntryClient } from '@/frontend/lib/api'
import { inboxSourceFilterReadAllowed } from '@/frontend/lib/messenger-capability-gates'
import { formatBurnSuccessUserMessage } from '@/frontend/lib/burn-success-message'
import { purgeMailboxMessageHybrid, teamBroadcastPurgeHint } from '@/frontend/lib/purge-message-hybrid'
import {
  collectInboxPurgeLocalSiblingIds,
  toLocalKeptAfterChainPurge,
} from '@/frontend/lib/inbox-purge-local-siblings'
import { scrubIdsFromAllInboxCaches } from '@/frontend/lib/inbox-cache-scrub'
import {
  confirmChainPurgeStart,
  confirmKeepLocalCopyAfterChainPurge,
} from '@/frontend/lib/purge-keep-local-confirm'
import { contactDisplayLabel } from '@/frontend/lib/contact-display'
import type { InboxOverviewCategory } from '@/frontend/lib/inbox-overview-filter'
import {
  filterInboxMessagesForContactConversation,
  resolveContactConversationMatch,
} from '@/frontend/lib/contact-conversation-filter'
import {
  resolveActiveInboxDisplayMessages,
} from '@/frontend/lib/inbox-conversation-display'
import {
  countUnreadInboxByOverviewCategory,
  inboxScopeKey,
  markInboxOverviewCategorySeenFromMessages,
  readInboxOverviewLastSeen,
} from '@/frontend/lib/inbox-overview-unread'
import {
  filterInboxMessagesByPartnerAndDirection,
  buildPartnerLastMessageAtMap,
  isIgnoredInboxCounterpartyAddress,
  messageCounterpartyAddress,
  messageTouchesInternetTransport,
  messageTouchesMeshTransport,
  messageTouchesTelegramTransport,
  uniqueCounterpartyAddresses,
  type InboxDirectionFilter,
} from '@/frontend/features/inbox/inbox-partner-filter'
import { collapseNearDuplicateThreadRows } from '@/frontend/lib/message-dedup'
import type { InboxFeedReadPort } from '@/frontend/features/messenger-ports'
import type { Message } from '@/frontend/lib/types'
import { messageMatchesInboxWireFilter, type InboxWireFilter } from '@/frontend/lib/inbox-wire-filter'
import {
  messageMatchesInboxMediaFilter,
  type InboxMediaFilter,
} from '@/frontend/lib/inbox-media-filter'
import {
  messageMatchesInboxSourceFilter,
  type InboxSourceFilter,
} from '@/frontend/lib/inbox-source-filter'
import {
  clearInboxBrowserViewFilters,
  INBOX_FILTERS_CLEARED_EVENT,
  IOTA_INBOX_ONLY_LS,
  INBOX_HIDDEN_IDS_LS,
  INBOX_PARTNER_MEMORY_BLOCKED_LS,
  INBOX_PARTNER_MEMORY_LS,
  INBOX_WIRE_FILTER_LS,
  MESH_INBOX_ONLY_LS,
} from '@/frontend/lib/inbox-browser-view-state'
import { readPinnedPinnwandIds, togglePinnedPinnwandId } from '@/frontend/lib/pinnwand-pin-store'
import { readMessengerGroups } from '@/frontend/lib/messenger-group-store'
import { sortInboxPinnwandFirst } from '@/frontend/lib/inbox-pinnwand-sort'
import {
  messageBelongsToPinnwand,
  type PinnwandMatchContext,
} from '@/frontend/lib/messenger-pinnwand-capabilities'
import {
  countUnreadByPartner,
  isInboxMessageUnreadForPartner,
  markPartnerSeenFromMessages,
  readPartnerLastSeenMap,
} from '@/frontend/lib/inbox-partner-unread'
import type { InboxUnreadThreadOption } from '@/frontend/components/chat-view-inbox-unread-threads-strip'
import { selectPinnwandFeedMessages } from '@/frontend/lib/pinnwand-feed-messages'
import { TELEGRAM_ALARM_INBOX_PARTNER_KEY } from '@/frontend/lib/telegram-alarm-group-prefs'

export type UseChatViewInboxLocalUiParams = InboxFeedReadPort & {
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>
  loadMessages: (
    mode?: 'reset' | 'append' | 'poll',
    packageIdOverride?: unknown,
    opts?: { silent?: boolean }
  ) => Promise<void>
  setSending: (v: boolean) => void
  setStatus: (s: 'idle' | 'success' | 'error') => void
  setStatusMsg: (msg: string) => void
  myAddress: string
  contactDirectory: Record<string, ContactMeshEntryClient>
  /** Team-Mailbox für Gruppen-Broadcast-Erkennung im Kanal-Filter. */
  teamMailboxObjectId?: string | null
  /** M3: Brett-Kontext für Lagebild-Erkennung (Empfänger + ggf. Whitelist). */
  pinnwandMatchContext?: PinnwandMatchContext | null
  /** Helfer/Simple: Kategorie-Chips + Listenfilter (Lagebild aus „Alle“ wenn Streifen). */
  inboxOverviewEnabled?: boolean
  excludePinnwandFromOverviewAlle?: boolean
  apiStatus?: ApiStatus | null
  /**
   * Hart vom Sendepfad (Online/Funk/IOTA/Telegram) — immer aktiv, unabhängig von Kanal-Filter-Chips
   * und Capability-Resets der Chip-Quelle.
   */
  sendPathInboxSourceFilter?: InboxSourceFilter
}

export function useChatViewInboxLocalUi(p: UseChatViewInboxLocalUiParams) {
  const {
    messages,
    setMessages,
    loadMessages,
    setSending,
    setStatus,
    setStatusMsg,
    myAddress,
    contactDirectory,
    teamMailboxObjectId = null,
    pinnwandMatchContext = null,
    inboxOverviewEnabled = false,
    excludePinnwandFromOverviewAlle = false,
    apiStatus = null,
    sendPathInboxSourceFilter = 'all',
  } = p

  const [inboxChannelFiltersArmed, setInboxChannelFiltersArmedState] = useState(false)
  const [inboxWireFiltersArmed, setInboxWireFiltersArmedState] = useState(false)
  const [inboxPartnerFiltersArmed, setInboxPartnerFiltersArmedState] = useState(false)
  const [inboxConversationGroupId, setInboxConversationGroupIdState] = useState<string | null>(null)

  const [pinnedPinnwandIds, setPinnedPinnwandIds] = useState<Set<string>>(() => new Set())
  const [hiddenInboxIds, setHiddenInboxIds] = useState<Set<string>>(() => new Set())
  const [protokollMarkedIds, setProtokollMarkedIds] = useState<Set<string>>(() => new Set())
  const [inboxSelectMode, setInboxSelectMode] = useState(false)
  const [selectedInboxIds, setSelectedInboxIds] = useState<Set<string>>(() => new Set())

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const h = sessionStorage.getItem(INBOX_HIDDEN_IDS_LS)
      if (h) setHiddenInboxIds(new Set(JSON.parse(h) as string[]))
      const pr = sessionStorage.getItem('morg.protokoll.marked.ids')
      if (pr) setProtokollMarkedIds(new Set(JSON.parse(pr) as string[]))
      setPinnedPinnwandIds(readPinnedPinnwandIds())
    } catch {
      /* ignore */
    }
  }, [])

  const displayMessages = useMemo(
    () =>
      messages.filter(
        (m) => !hiddenInboxIds.has(m.id) && !m.id.startsWith('morg-pkg-')
      ),
    [messages, hiddenInboxIds]
  )

  /** Schnellfilter: Gesprächspartner + Kanal (Eingang/Ausgang). */
  const [inboxPartnerKey, setInboxPartnerKey] = useState<string | null>(null)
  const [inboxDirectionFilter, setInboxDirectionFilter] = useState<InboxDirectionFilter>('all')
  const [inboxSourceFilter, setInboxSourceFilterState] = useState<InboxSourceFilter>('all')

  useEffect(() => {
    if (inboxSourceFilterReadAllowed(apiStatus, inboxSourceFilter)) return
    setInboxSourceFilterState('all')
  }, [apiStatus, inboxSourceFilter])
  const [inboxWireFilter, setInboxWireFilterState] = useState<InboxWireFilter>('all')
  const [inboxMediaFilter, setInboxMediaFilter] = useState<InboxMediaFilter>('all')
  const [inboxOverviewCategory, setInboxOverviewCategoryState] =
    useState<InboxOverviewCategory>('alle')
  const [overviewLastSeen, setOverviewLastSeen] = useState(() =>
    readInboxOverviewLastSeen(inboxScopeKey(myAddress))
  )
  const [partnerLastSeenMap, setPartnerLastSeenMap] = useState(() =>
    readPartnerLastSeenMap(inboxScopeKey(myAddress))
  )
  const [inboxPartnerMemory, setInboxPartnerMemory] = useState<string[]>([])
  const [inboxPartnerBlockedNorms, setInboxPartnerBlockedNorms] = useState<Set<string>>(() => new Set())

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      /** Transport-Filter nicht aus alter Session — gesamter Posteingang standardmäßig. */
      try {
        sessionStorage.setItem(MESH_INBOX_ONLY_LS, '0')
        sessionStorage.setItem(IOTA_INBOX_ONLY_LS, '0')
        sessionStorage.setItem(INBOX_WIRE_FILTER_LS, 'all')
      } catch {
        /* ignore */
      }
      setInboxWireFilterState('all')
      let blockedNorms = new Set<string>()
      const rawBlocked = window.localStorage.getItem(INBOX_PARTNER_MEMORY_BLOCKED_LS)
      if (rawBlocked) {
        const b = JSON.parse(rawBlocked) as unknown
        if (Array.isArray(b)) {
          blockedNorms = new Set(
            b
              .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
              .map((v) => v.trim().toLowerCase())
          )
          setInboxPartnerBlockedNorms(blockedNorms)
        }
      }
      const raw = window.localStorage.getItem(INBOX_PARTNER_MEMORY_LS)
      if (raw) {
        const arr = JSON.parse(raw) as unknown
        if (Array.isArray(arr)) {
          const unique = Array.from(
            new Map(
              arr
                .filter(
                  (v): v is string =>
                    typeof v === 'string' && v.trim().length > 0 && !isIgnoredInboxCounterpartyAddress(v)
                )
                .map((v) => [v.trim().toLowerCase(), v.trim()])
            ).values()
          ).filter((a) => !blockedNorms.has(a.trim().toLowerCase()))
          setInboxPartnerMemory(unique)
        }
      }
    } catch {
      /* ignore */
    }
  }, [])

  /** Posteingang-Reload leert sessionStorage — React-Filter (z. B. „nur Klartext“) sonst weiter aktiv. */
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onCleared = () => {
      setHiddenInboxIds(new Set())
      setInboxPartnerKey(null)
      setInboxDirectionFilter('all')
      setInboxSourceFilterState('all')
      setInboxWireFilterState('all')
      setInboxMediaFilter('all')
      setInboxChannelFiltersArmedState(false)
      setInboxWireFiltersArmedState(false)
      setInboxPartnerFiltersArmedState(false)
      setInboxConversationGroupIdState(null)
    }
    window.addEventListener(INBOX_FILTERS_CLEARED_EVENT, onCleared)
    return () => window.removeEventListener(INBOX_FILTERS_CLEARED_EVENT, onCleared)
  }, [])

  const observedPartnerNormsKey = useMemo(() => {
    return uniqueCounterpartyAddresses(displayMessages, myAddress)
      .map((v) => v.trim().toLowerCase())
      .filter((v) => v.length > 0)
      .sort()
      .join('|')
  }, [displayMessages, myAddress])

  useEffect(() => {
    if (!observedPartnerNormsKey) return
    const observedNorms = observedPartnerNormsKey.split('|')
    setInboxPartnerMemory((prev) => {
      const prevNorms = new Set(prev.map((v) => v.trim().toLowerCase()))
      let hasNew = false
      for (const n of observedNorms) {
        if (inboxPartnerBlockedNorms.has(n)) continue
        if (!prevNorms.has(n)) {
          hasNew = true
          break
        }
      }
      if (!hasNew) return prev

      const byNorm = new Map(prev.map((v) => [v.trim().toLowerCase(), v.trim().toLowerCase()]))
      for (const n of observedNorms) {
        if (inboxPartnerBlockedNorms.has(n)) continue
        byNorm.set(n, n)
      }
      const merged = Array.from(byNorm.values())
        .filter((a) => !inboxPartnerBlockedNorms.has(a))
        .sort((a, b) => a.localeCompare(b))
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(INBOX_PARTNER_MEMORY_LS, JSON.stringify(merged))
        } catch {
          /* ignore */
        }
      }
      return merged
    })
  }, [observedPartnerNormsKey, inboxPartnerBlockedNorms])

  const setInboxWireFilter = useCallback((f: InboxWireFilter) => {
    setInboxWireFilterState(f)
    if (typeof window === 'undefined') return
    try {
      sessionStorage.setItem(INBOX_WIRE_FILTER_LS, f)
    } catch {
      /* ignore */
    }
  }, [])

  const setInboxSourceFilter = useCallback((f: InboxSourceFilter) => {
    setInboxSourceFilterState(f)
  }, [])

  const setInboxChannelFiltersArmed = useCallback((armed: boolean) => {
    setInboxChannelFiltersArmedState(armed)
    if (!armed) {
      setInboxDirectionFilter('all')
      setInboxSourceFilterState('all')
    }
  }, [])

  const setInboxWireFiltersArmed = useCallback((armed: boolean) => {
    setInboxWireFiltersArmedState(armed)
    if (!armed) setInboxWireFilterState('all')
  }, [])

  const setInboxPartnerFiltersArmed = useCallback((armed: boolean) => {
    setInboxPartnerFiltersArmedState(armed)
    if (!armed) {
      setInboxPartnerKey(null)
      setInboxConversationGroupIdState(null)
    }
  }, [])

  const setInboxConversationGroupId = useCallback((groupId: string | null) => {
    setInboxConversationGroupIdState(groupId?.trim() || null)
  }, [])

  const removeInboxPartnerFromQuickList = useCallback(
    (
      address: string,
      opts?: { hideMatchingMessages?: boolean; messageTransport?: 'mesh' | 'iota' | 'all' }
    ) => {
      const raw = address.trim()
      const n = raw.toLowerCase()
      if (!n) return

      setInboxPartnerBlockedNorms((prevBlocked) => {
        const nextBlocked = new Set(prevBlocked)
        nextBlocked.add(n)
        if (typeof window !== 'undefined') {
          try {
            window.localStorage.setItem(INBOX_PARTNER_MEMORY_BLOCKED_LS, JSON.stringify([...nextBlocked]))
          } catch {
            /* ignore */
          }
        }
        return nextBlocked
      })

      setInboxPartnerMemory((prev) => {
        const next = prev.filter((a) => a.trim().toLowerCase() !== n)
        if (typeof window !== 'undefined') {
          try {
            window.localStorage.setItem(INBOX_PARTNER_MEMORY_LS, JSON.stringify(next))
          } catch {
            /* ignore */
          }
        }
        return next
      })

      setInboxPartnerKey((cur) => (cur != null && cur.trim().toLowerCase() === n ? null : cur))

      if (opts?.hideMatchingMessages && opts.messageTransport && myAddress.trim()) {
        const transport = opts.messageTransport
        const pred =
          transport === 'all'
            ? (m: Message) => {
                const cp = messageCounterpartyAddress(m, myAddress)
                return !!cp && cp.trim().toLowerCase() === n
              }
            : transport === 'mesh'
              ? (m: Message) => {
                  const cp = messageCounterpartyAddress(m, myAddress)
                  return !!cp && cp.trim().toLowerCase() === n && messageTouchesMeshTransport(m)
                }
              : (m: Message) => {
                  const cp = messageCounterpartyAddress(m, myAddress)
                  return !!cp && cp.trim().toLowerCase() === n && messageTouchesInternetTransport(m)
                }
        setHiddenInboxIds((prev) => {
          const sett = new Set(prev)
          for (const m of messages) {
            if (pred(m)) sett.add(m.id)
          }
          try {
            sessionStorage.setItem(INBOX_HIDDEN_IDS_LS, JSON.stringify([...sett]))
          } catch {
            /* ignore */
          }
          return sett
        })
      }
    },
    [myAddress, messages]
  )

  const sourceFilterCtx = useMemo(
    () => ({
      pinnwandMatch: pinnwandMatchContext,
      teamMailboxObjectId: teamMailboxObjectId ?? undefined,
    }),
    [pinnwandMatchContext, teamMailboxObjectId]
  )

  const partnerFilteredMessages = useMemo(() => {
    let rows = collapseNearDuplicateThreadRows(displayMessages)
    /**
     * Sendepfad zuerst. Wenn der Pfad (z. B. Funk) alles ausblendet, soft-fallback:
     * sonst wirkt der Posteingang „weg“ (Quelle-Chips sind aus, kein Weg zu „Alle“).
     */
    if (sendPathInboxSourceFilter !== 'all') {
      const pathRows = rows.filter((m) =>
        messageMatchesInboxSourceFilter(m, sendPathInboxSourceFilter, sourceFilterCtx)
      )
      if (pathRows.length > 0 || rows.length === 0) {
        rows = pathRows
      }
      /** else: geladene Nicht-Pfad-Zeilen behalten — Hinweis unten erklärt Soft-Fallback. */
    }
    if (inboxPartnerFiltersArmed) {
      if (inboxConversationGroupId) {
        const group = readMessengerGroups().find((g) => g.id === inboxConversationGroupId)
        if (group) {
          rows = filterInboxMessagesByPartnerAndDirection(rows, myAddress, null, 'all', {
            groupMemberAddresses: group.memberAddresses,
            teamMailboxObjectId: group.teamMailboxObjectId,
          })
        }
      } else if (inboxPartnerKey?.trim().toLowerCase() === TELEGRAM_ALARM_INBOX_PARTNER_KEY) {
        rows = rows.filter((m) => messageTouchesTelegramTransport(m))
      } else if (inboxPartnerKey?.trim()) {
        const key = inboxPartnerKey.trim().toLowerCase()
        const meNorm = myAddress.trim().toLowerCase()
        if (meNorm && key === meNorm) {
          rows = filterInboxMessagesByPartnerAndDirection(rows, myAddress, meNorm, 'all')
        } else {
          const contactMatch = resolveContactConversationMatch(key, contactDirectory)
          rows = filterInboxMessagesForContactConversation(rows, myAddress, key, 'all', {
            contactMatch,
          })
        }
      }
    }
    /** Richtung immer — Eingang/Ausgang filtert sofort. */
    if (inboxDirectionFilter !== 'all') {
      rows = filterInboxMessagesByPartnerAndDirection(rows, myAddress, null, inboxDirectionFilter)
    }
    if (inboxChannelFiltersArmed && inboxSourceFilter !== 'all') {
      rows = rows.filter((m) => messageMatchesInboxSourceFilter(m, inboxSourceFilter, sourceFilterCtx))
    }
    return rows
  }, [
    displayMessages,
    myAddress,
    inboxPartnerKey,
    inboxDirectionFilter,
    inboxSourceFilter,
    inboxChannelFiltersArmed,
    inboxPartnerFiltersArmed,
    inboxConversationGroupId,
    sourceFilterCtx,
    contactDirectory,
    sendPathInboxSourceFilter,
  ])

  /** Inhalt-Chips wirken sofort — „Alles“ = kein Wire-Filter. */
  const wireFilteredMessages = useMemo(() => {
    if (inboxWireFilter === 'all') return partnerFilteredMessages
    return partnerFilteredMessages.filter((m) => messageMatchesInboxWireFilter(m, inboxWireFilter))
  }, [partnerFilteredMessages, inboxWireFilter])

  const mediaFilteredMessages = useMemo(() => {
    if (inboxMediaFilter === 'all') return wireFilteredMessages
    return wireFilteredMessages.filter((m) => messageMatchesInboxMediaFilter(m, inboxMediaFilter))
  }, [wireFilteredMessages, inboxMediaFilter])

  useEffect(() => {
    setPartnerLastSeenMap(readPartnerLastSeenMap(inboxScopeKey(myAddress)))
  }, [myAddress])

  const partnerUnreadByNorm = useMemo(
    () =>
      countUnreadByPartner(
        wireFilteredMessages,
        myAddress,
        partnerLastSeenMap,
        pinnwandMatchContext
      ),
    [wireFilteredMessages, myAddress, partnerLastSeenMap, pinnwandMatchContext]
  )

  const partnerLastMessageAt = useMemo(
    () => buildPartnerLastMessageAtMap(displayMessages, myAddress),
    [displayMessages, myAddress]
  )

  const inboxPartnerOptions = useMemo(() => {
    const live = uniqueCounterpartyAddresses(displayMessages, myAddress)
    const byNorm = new Map<string, string>()
    for (const a of inboxPartnerMemory) byNorm.set(a.trim().toLowerCase(), a.trim())
    for (const a of live) byNorm.set(a.trim().toLowerCase(), a.trim())
    const addrs = Array.from(byNorm.values()).filter(
      (a) =>
        !inboxPartnerBlockedNorms.has(a.trim().toLowerCase()) &&
        !isIgnoredInboxCounterpartyAddress(a)
    )
    return addrs
      .map((address) => {
        const label = contactDisplayLabel(contactDirectory, address)
        const short =
          address.startsWith('0x') && address.length > 12
            ? `${address.slice(0, 8)}…${address.slice(-4)}`
            : address
        const norm = address.trim().toLowerCase()
        return {
          address,
          label: label || short,
          unreadCount: partnerUnreadByNorm[norm] ?? 0,
          lastMessageAt: partnerLastMessageAt[norm] ?? 0,
        }
      })
      .sort((a, b) => a.label.localeCompare(b.label, 'de'))
  }, [
    displayMessages,
    myAddress,
    contactDirectory,
    inboxPartnerMemory,
    inboxPartnerBlockedNorms,
    partnerUnreadByNorm,
    partnerLastMessageAt,
  ])

  const inboxUnreadThreadOptions = useMemo((): InboxUnreadThreadOption[] => {
    return inboxPartnerOptions
      .filter((o) => (o.unreadCount ?? 0) > 0)
      .sort((a, b) => (b.unreadCount ?? 0) - (a.unreadCount ?? 0))
      .slice(0, 6)
      .map((o) => ({
        address: o.address,
        label: o.label,
        unreadCount: o.unreadCount ?? 0,
      }))
  }, [inboxPartnerOptions])

  useEffect(() => {
    if (!inboxPartnerKey?.trim()) return
    const next = markPartnerSeenFromMessages(
      inboxScopeKey(myAddress),
      inboxPartnerKey,
      wireFilteredMessages,
      myAddress,
      pinnwandMatchContext
    )
    setPartnerLastSeenMap(next)
  }, [inboxPartnerKey, wireFilteredMessages, myAddress, pinnwandMatchContext])

  const isInboxMessageUnread = useCallback(
    (msg: Message) =>
      isInboxMessageUnreadForPartner(msg, myAddress, partnerLastSeenMap, pinnwandMatchContext),
    [myAddress, partnerLastSeenMap, pinnwandMatchContext]
  )

  const filteredDisplayMessages = useMemo(() => mediaFilteredMessages, [mediaFilteredMessages])

  const sortedFilteredDisplayMessages = useMemo(
    () =>
      sortInboxPinnwandFirst(
        filteredDisplayMessages,
        pinnwandMatchContext,
        pinnedPinnwandIds.size > 0 ? pinnedPinnwandIds : undefined
      ),
    [filteredDisplayMessages, pinnwandMatchContext, pinnedPinnwandIds]
  )

  const inboxOverviewCtx = useMemo(
    () => ({
      myAddress,
      broadcastAddress: pinnwandMatchContext?.broadcastAddress ?? '',
      pinnwandMatch: pinnwandMatchContext,
      excludePinnwandFromAlle: excludePinnwandFromOverviewAlle,
    }),
    [myAddress, pinnwandMatchContext, excludePinnwandFromOverviewAlle]
  )

  useEffect(() => {
    setOverviewLastSeen(readInboxOverviewLastSeen(inboxScopeKey(myAddress)))
  }, [myAddress])

  const markOverviewCategorySeen = useCallback(
    (category: InboxOverviewCategory) => {
      const next = markInboxOverviewCategorySeenFromMessages(
        inboxScopeKey(myAddress),
        category,
        wireFilteredMessages,
        inboxOverviewCtx
      )
      setOverviewLastSeen(next)
    },
    [myAddress, wireFilteredMessages, inboxOverviewCtx]
  )

  const setInboxOverviewCategory = useCallback((category: InboxOverviewCategory) => {
    setInboxOverviewCategoryState(category)
    if (category === 'alle') {
      setInboxChannelFiltersArmed(false)
      setInboxSourceFilterState('all')
      return
    }
    const source: InboxSourceFilter =
      category === 'lagebild'
        ? 'lagebild'
        : category === 'funk'
          ? 'funk'
          : 'mailbox'
    setInboxSourceFilterState(source)
    setInboxChannelFiltersArmedState(true)
  }, [setInboxChannelFiltersArmed])

  useEffect(() => {
    if (!inboxOverviewEnabled) return
    markOverviewCategorySeen(inboxOverviewCategory)
    if (inboxOverviewCategory === 'alle' && excludePinnwandFromOverviewAlle) {
      markOverviewCategorySeen('lagebild')
    }
  }, [
    inboxOverviewEnabled,
    inboxOverviewCategory,
    excludePinnwandFromOverviewAlle,
    wireFilteredMessages,
    markOverviewCategorySeen,
  ])

  const inboxOverviewUnreadCounts = useMemo(
    () => countUnreadInboxByOverviewCategory(wireFilteredMessages, inboxOverviewCtx, overviewLastSeen),
    [wireFilteredMessages, inboxOverviewCtx, overviewLastSeen]
  )

  const overviewFilteredDisplayMessages = useMemo(
    () =>
      resolveActiveInboxDisplayMessages(sortedFilteredDisplayMessages, {
        overviewEnabled: inboxOverviewEnabled,
        category: inboxOverviewCategory,
        ctx: inboxOverviewCtx,
        inboxPartnerFiltersArmed,
        inboxPartnerKey,
        inboxConversationGroupId,
      }),
    [
      sortedFilteredDisplayMessages,
      inboxOverviewEnabled,
      inboxOverviewCategory,
      inboxOverviewCtx,
      inboxPartnerFiltersArmed,
      inboxPartnerKey,
      inboxConversationGroupId,
    ]
  )

  const pinnwandFeedMessages = useMemo(
    () =>
      selectPinnwandFeedMessages(
        displayMessages,
        pinnwandMatchContext,
        pinnedPinnwandIds.size > 0 ? pinnedPinnwandIds : undefined
      ),
    [displayMessages, pinnwandMatchContext, pinnedPinnwandIds]
  )

  const isPinnwandInboxMessage = useCallback(
    (msg: Message) =>
      pinnwandMatchContext?.broadcastAddress.trim()
        ? messageBelongsToPinnwand(msg, pinnwandMatchContext)
        : false,
    [pinnwandMatchContext]
  )

  const togglePinnedPinnwand = useCallback((id: string) => {
    const nowPinned = togglePinnedPinnwandId(id)
    setPinnedPinnwandIds(readPinnedPinnwandIds())
    return nowPinned
  }, [])

  const onHideInboxMessageLocal = useCallback((id: string) => {
    setHiddenInboxIds((prev) => {
      const n = new Set(prev)
      n.add(id)
      try {
        sessionStorage.setItem(INBOX_HIDDEN_IDS_LS, JSON.stringify([...n]))
      } catch {
        /* ignore */
      }
      return n
    })
  }, [])

  const onPurgeInboxMessageChain = useCallback(
    async (msg: Message) => {
      if (!msg.chainNonce || !msg.chainPurgeable) {
        setStatus('error')
        setStatusMsg(
          'Burn nicht möglich (nur Funk/Event oder fehlende Nonce). Siehe ENABLE_PURGE / MAILBOX_ID.'
        )
        setTimeout(() => setStatus('idle'), 8000)
        return
      }
      const isStealth = msg.chainPurgeKind === 'stealth' || msg.id.startsWith('stealth:')
      if (!confirmChainPurgeStart({ stealth: isStealth })) return
      /** OK = lokale Kopie behalten, Abbrechen = auch lokal entfernen. */
      const keepLocal = confirmKeepLocalCopyAfterChainPurge()
      setSending(true)
      try {
        const r = await purgeMailboxMessageHybrid(msg, { backendReachable: true })
        if (r.ok) {
          const siblingIds = collectInboxPurgeLocalSiblingIds(msg, messages)
          scrubIdsFromAllInboxCaches(siblingIds)
          setHiddenInboxIds((prev) => {
            const n = new Set(prev)
            for (const id of siblingIds) n.add(id)
            try {
              sessionStorage.setItem(INBOX_HIDDEN_IDS_LS, JSON.stringify([...n]))
            } catch {
              /* ignore */
            }
            return n
          })
          if (keepLocal) {
            const kept = toLocalKeptAfterChainPurge(msg)
            setMessages((prev) => {
              const without = prev.filter((m) => !siblingIds.includes(m.id))
              return [kept, ...without]
            })
          } else {
            setMessages((prev) => prev.filter((m) => !siblingIds.includes(m.id)))
          }
          setStatus('success')
          setStatusMsg(
            (r.message ||
              formatBurnSuccessUserMessage({
                baseMessage: 'Nachricht geburnt (Storage-Rebate).',
                storageRebateMist: r.storageRebate,
              })) +
              (keepLocal
                ? ' Lokale Kopie behalten.'
                : ' Lokal aus Posteingang/Ausgang entfernt.')
          )
          void loadMessages('reset', undefined, { silent: true })
        } else {
          setStatus('error')
          const hint = teamBroadcastPurgeHint(msg, myAddress)
          setStatusMsg(r.error || hint || r.message || 'Burn fehlgeschlagen')
        }
      } finally {
        setSending(false)
        setTimeout(() => setStatus('idle'), 6000)
      }
    },
    [loadMessages, messages, myAddress, setMessages, setSending, setStatus, setStatusMsg]
  )

  const toggleProtokollMark = useCallback((id: string) => {
    setProtokollMarkedIds((prev) => {
      const n = new Set(prev)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      try {
        sessionStorage.setItem('morg.protokoll.marked.ids', JSON.stringify([...n]))
      } catch {
        /* ignore */
      }
      return n
    })
  }, [])

  const toggleInboxSelection = useCallback((id: string) => {
    setSelectedInboxIds((prev) => {
      const n = new Set(prev)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  }, [])

  const selectAllVisibleInbox = useCallback(() => {
    setSelectedInboxIds(new Set(sortedFilteredDisplayMessages.map((m) => m.id)))
  }, [sortedFilteredDisplayMessages])

  const clearInboxSelection = useCallback(() => setSelectedInboxIds(new Set()), [])

  const onHideAllVisibleLocal = useCallback(() => {
    const visible = filteredDisplayMessages
    setHiddenInboxIds((prev) => {
      if (prev.size > 0) {
        try {
          sessionStorage.removeItem(INBOX_HIDDEN_IDS_LS)
        } catch {
          /* ignore */
        }
        setStatus('success')
        setStatusMsg('Ausgeblendete Nachrichten wieder eingeblendet (nur dieser Browser).')
        setTimeout(() => setStatus('idle'), 4000)
        return new Set()
      }
      if (visible.length === 0) {
        setStatus('error')
        setStatusMsg('Keine sichtbaren Zeilen — Filter „Alles“ / Partner prüfen.')
        setTimeout(() => setStatus('idle'), 5000)
        return prev
      }
      const n = new Set(prev)
      for (const m of visible) n.add(m.id)
      try {
        sessionStorage.setItem(INBOX_HIDDEN_IDS_LS, JSON.stringify([...n]))
      } catch {
        /* ignore */
      }
      setStatus('success')
      setStatusMsg(`${visible.length} Zeile(n) lokal ausgeblendet (Chain unverändert).`)
      setTimeout(() => setStatus('idle'), 4000)
      return n
    })
  }, [filteredDisplayMessages, setStatus, setStatusMsg])

  const onBulkHideSelected = useCallback(() => {
    setHiddenInboxIds((prev) => {
      const n = new Set(prev)
      for (const id of selectedInboxIds) n.add(id)
      try {
        sessionStorage.setItem(INBOX_HIDDEN_IDS_LS, JSON.stringify([...n]))
      } catch {
        /* ignore */
      }
      return n
    })
    setSelectedInboxIds(new Set())
    setInboxSelectMode(false)
  }, [selectedInboxIds])

  const onBulkPurgeSelected = useCallback(async () => {
    const list = sortedFilteredDisplayMessages.filter(
      (m) => selectedInboxIds.has(m.id) && m.chainPurgeable && m.chainNonce
    )
    if (list.length === 0) {
      setStatus('error')
      setStatusMsg('Keine burnbaren Nachrichten ausgewählt (Mailbox-Eintrag nötig).')
      setTimeout(() => setStatus('idle'), 7000)
      return
    }
    if (!confirmChainPurgeStart({ count: list.length })) return
    const keepLocal = confirmKeepLocalCopyAfterChainPurge()
    setSending(true)
    try {
      let rebateSum = 0n
      const allSiblingIds = new Set<string>()
      const keptRows: Message[] = []
      for (const msg of list) {
        const r = await purgeMailboxMessageHybrid(msg, { backendReachable: true })
        if (!r.ok) {
          setStatus('error')
          setStatusMsg(r.error || r.message || 'Burn fehlgeschlagen')
          setTimeout(() => setStatus('idle'), 8000)
          return
        }
        if (r.storageRebate) {
          try {
            rebateSum += BigInt(r.storageRebate)
          } catch {
            /* ignore */
          }
        }
        const siblingIds = collectInboxPurgeLocalSiblingIds(msg, messages)
        for (const id of siblingIds) allSiblingIds.add(id)
        if (keepLocal) keptRows.push(toLocalKeptAfterChainPurge(msg))
      }
      const siblingList = [...allSiblingIds]
      scrubIdsFromAllInboxCaches(siblingList)
      setHiddenInboxIds((prev) => {
        const n = new Set(prev)
        for (const id of siblingList) n.add(id)
        try {
          sessionStorage.setItem(INBOX_HIDDEN_IDS_LS, JSON.stringify([...n]))
        } catch {
          /* ignore */
        }
        return n
      })
      setMessages((prev) => {
        const without = prev.filter((x) => !allSiblingIds.has(x.id))
        return keepLocal ? [...keptRows, ...without] : without
      })
      setStatus('success')
      setStatusMsg(
        formatBurnSuccessUserMessage({
          baseMessage: `${list.length} Nachricht(en) geburnt (Rebate).`,
          storageRebateMist: rebateSum > 0n ? rebateSum.toString() : undefined,
        }) +
          (keepLocal
            ? ' Lokale Kopien behalten.'
            : ' Lokal aus Posteingang/Ausgang entfernt.')
      )
      void loadMessages('reset', undefined, { silent: true })
    } finally {
      setSending(false)
      setSelectedInboxIds(new Set())
      setInboxSelectMode(false)
      setTimeout(() => setStatus('idle'), 6000)
    }
  }, [
    sortedFilteredDisplayMessages,
    selectedInboxIds,
    messages,
    loadMessages,
    setMessages,
    setSending,
    setStatus,
    setStatusMsg,
  ])

  const selectedVisibleMessages = useCallback(
    () => sortedFilteredDisplayMessages.filter((m) => selectedInboxIds.has(m.id)),
    [sortedFilteredDisplayMessages, selectedInboxIds]
  )

  const onBulkMarkProtokollSelected = useCallback(() => {
    const ids = [...selectedInboxIds]
    if (ids.length === 0) return
    setProtokollMarkedIds((prev) => {
      const n = new Set(prev)
      for (const id of ids) n.add(id)
      try {
        sessionStorage.setItem('morg.protokoll.marked.ids', JSON.stringify([...n]))
      } catch {
        /* ignore */
      }
      return n
    })
    setStatus('success')
    setStatusMsg(`${ids.length} für Protokoll markiert.`)
    setTimeout(() => setStatus('idle'), 4000)
  }, [selectedInboxIds, setStatus, setStatusMsg])

  const onBulkCopySelected = useCallback(() => {
    const list = selectedVisibleMessages()
    if (list.length === 0) return
    const text = list.map((m) => `${m.content ?? ''}`).join('\n\n---\n\n')
    void navigator.clipboard.writeText(text).then(
      () => {
        setStatus('success')
        setStatusMsg(
          list.length === 1
            ? 'Inhalt/Wire kopiert.'
            : `${list.length} Inhalte/Wires in die Zwischenablage.`
        )
        setTimeout(() => setStatus('idle'), 4000)
      },
      () => {
        setStatus('error')
        setStatusMsg('Kopieren fehlgeschlagen.')
        setTimeout(() => setStatus('idle'), 5000)
      }
    )
  }, [selectedVisibleMessages, setStatus, setStatusMsg])

  const onBulkExportJsonSelected = useCallback(() => {
    const list = selectedVisibleMessages()
    if (list.length === 0) return
    const json = JSON.stringify(
      {
        schema: 'morgendrot.sneakernet.bulk.v1',
        exportedAt: Date.now(),
        count: list.length,
        messages: list.map((msg) => ({
          id: msg.id,
          from: msg.from,
          timestamp: msg.timestamp,
          encryptedFlag: msg.encrypted === true,
          recipient: msg.recipient ?? null,
          transports: msg.transports ?? null,
          content: msg.content,
        })),
      },
      null,
      2
    )
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `morgendrot-selection-${list.length}.json`
    a.rel = 'noopener'
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    setStatus('success')
    setStatusMsg(`JSON-Snapshot: ${list.length} Nachricht(en).`)
    setTimeout(() => setStatus('idle'), 4000)
  }, [selectedVisibleMessages, setStatus, setStatusMsg])

  const onBulkHashSelected = useCallback(() => {
    const list = selectedVisibleMessages()
    if (list.length === 0) return
    void (async () => {
      try {
        const { hashInboxMessagesCanonical } = await import('@/frontend/lib/message-canonical-hash')
        const r = await hashInboxMessagesCanonical(list)
        await navigator.clipboard.writeText(r.clipboardText)
        setStatus('success')
        setStatusMsg(
          list.length === 1
            ? `Hash kopiert: ${r.hashes[0]?.entryHash.slice(0, 16)}…`
            : `${list.length} Nachrichten-Hashes kopiert (entry_hash je Block).`
        )
        setTimeout(() => setStatus('idle'), 6000)
      } catch (e) {
        setStatus('error')
        setStatusMsg(e instanceof Error ? e.message : 'Hash fehlgeschlagen.')
        setTimeout(() => setStatus('idle'), 6000)
      }
    })()
  }, [selectedVisibleMessages, setStatus, setStatusMsg])

  const resetInboxViewFilters = useCallback(() => {
    clearInboxBrowserViewFilters()
    setHiddenInboxIds((prev) => (prev.size === 0 ? prev : new Set()))
    setInboxPartnerKey((cur) => (cur == null ? cur : null))
    setInboxDirectionFilter((cur) => (cur === 'all' ? cur : 'all'))
    setInboxSourceFilterState((cur) => (cur === 'all' ? cur : 'all'))
    setInboxWireFilterState((cur) => (cur === 'all' ? cur : 'all'))
    setInboxMediaFilter((cur) => (cur === 'all' ? cur : 'all'))
    setInboxChannelFiltersArmedState(false)
    setInboxWireFiltersArmedState(false)
    setInboxPartnerFiltersArmedState(false)
  }, [])

  /** Geladen vs. sichtbar — konkrete Filter nennen (nicht pauschal „Nur Funk“). */
  const inboxVisibilityHint = useMemo(() => {
    const inboxMessages = messages.filter(
      (m) => !m.id.startsWith('morg-pkg-')
    )

    /** Funk/Telegram/IOTA-Pfad ohne passende Zeilen, aber andere geladen → Soft-Fallback aktiv. */
    if (
      sendPathInboxSourceFilter !== 'all' &&
      inboxMessages.length > 0 &&
      filteredDisplayMessages.length > 0
    ) {
      const pathOnly = inboxMessages.filter((m) =>
        messageMatchesInboxSourceFilter(m, sendPathInboxSourceFilter, sourceFilterCtx)
      )
      if (pathOnly.length === 0) {
        const pathLabel =
          sendPathInboxSourceFilter === 'funk'
            ? 'Funk'
            : sendPathInboxSourceFilter === 'telegram'
              ? 'Telegram'
              : sendPathInboxSourceFilter === 'iota'
                ? 'IOTA'
                : sendPathInboxSourceFilter
        if (sendPathInboxSourceFilter === 'funk') {
          return `Sendepfad ${pathLabel}: noch keine Mesh-Zeilen — zeige alle geladenen. Heltec in Morgendrot per Bluetooth verbinden, dann erscheinen Funk-Nachrichten hier.`
        }
        return `Sendepfad ${pathLabel}: keine passenden Zeilen — zeige alle geladenen.`
      }
    }

    if (inboxMessages.length === 0) {
      if (sendPathInboxSourceFilter === 'funk') {
        return 'Posteingang Funk: noch leer. Heltec in dieser App per Bluetooth verbinden (nicht nur Meshtastic-App) — oder Sendepfad „Online“, um Chain-Nachrichten zu sehen.'
      }
      return null
    }
    if (filteredDisplayMessages.length > 0) return null

    const hiddenLocal = inboxMessages.filter((m) => hiddenInboxIds.has(m.id)).length
    const reasons: string[] = []
    if (hiddenLocal > 0) reasons.push(`${hiddenLocal} lokal ausgeblendet`)
    if (inboxPartnerFiltersArmed && inboxPartnerKey) reasons.push('Partner-Filter')
    if (inboxDirectionFilter !== 'all') {
      reasons.push(`Richtung „${inboxDirectionFilter === 'in' ? 'Eingang' : 'Ausgang'}“`)
    }
    if (inboxWireFilter !== 'all') {
      reasons.push(inboxWireFilter === 'encrypted' ? 'nur verschlüsselt' : 'nur Klartext')
    }
    if (inboxMediaFilter !== 'all') {
      reasons.push(
        inboxMediaFilter === 'images'
          ? 'nur Bilder'
          : inboxMediaFilter === 'audio'
            ? 'nur Audio'
            : 'nur Dateien'
      )
    }
    if (sendPathInboxSourceFilter !== 'all') {
      reasons.push(`Sendepfad „${sendPathInboxSourceFilter}“`)
    } else if (inboxChannelFiltersArmed && inboxSourceFilter !== 'all') {
      reasons.push(`Quelle „${inboxSourceFilter}“`)
    }
    if (reasons.length === 0) {
      return `${inboxMessages.length} Nachrichten geladen, Anzeige leer — Filter unter Partner / Kanal / Posteingang prüfen.`
    }
    return `${inboxMessages.length} geladen, keine sichtbar: ${reasons.join(' · ')}.`
  }, [
    messages,
    filteredDisplayMessages,
    hiddenInboxIds,
    inboxPartnerKey,
    inboxChannelFiltersArmed,
    inboxPartnerFiltersArmed,
    inboxDirectionFilter,
    inboxWireFilter,
    inboxMediaFilter,
    inboxSourceFilter,
    sendPathInboxSourceFilter,
    sourceFilterCtx,
  ])

  /** Transport/Partner blockieren Mailbox — zurücksetzen. */
  useEffect(() => {
    /** Sendepfad-Filter: leerer Posteingang (z. B. Funk ohne Mesh) ist erwartet — nicht zurücksetzen. */
    if (sendPathInboxSourceFilter !== 'all') return
    if (inboxPartnerFiltersArmed && inboxPartnerKey?.trim()) return
    if (messages.length === 0) return
    if (displayMessages.length === 0) return
    const mbLoaded = messages.filter((m) => m.chainPurgeable === true).length
    const mbVisible = filteredDisplayMessages.filter((m) => m.chainPurgeable === true).length
    const transportFilterBlocksMailbox =
      inboxChannelFiltersArmed &&
      inboxSourceFilter === 'funk' &&
      mbLoaded > 0 &&
      mbVisible === 0
    const filtersActive =
      hiddenInboxIds.size > 0 ||
      inboxMediaFilter !== 'all' ||
      (inboxPartnerFiltersArmed && inboxPartnerKey != null) ||
      (inboxChannelFiltersArmed &&
        (inboxDirectionFilter !== 'all' || inboxSourceFilter !== 'all'))
    const needsReset =
      (filteredDisplayMessages.length === 0 && filtersActive) || transportFilterBlocksMailbox
    if (!needsReset) return
    resetInboxViewFilters()
  }, [
    messages,
    displayMessages.length,
    filteredDisplayMessages,
    hiddenInboxIds.size,
    inboxPartnerKey,
    sendPathInboxSourceFilter,
    inboxChannelFiltersArmed,
    inboxPartnerFiltersArmed,
    inboxDirectionFilter,
    inboxSourceFilter,
    inboxMediaFilter,
    resetInboxViewFilters,
  ])

  return {
    protokollMarkedIds,
    pinnedPinnwandIds,
    togglePinnedPinnwand,
    inboxSelectMode,
    setInboxSelectMode,
    selectedInboxIds,
    displayMessages,
    filteredDisplayMessages: overviewFilteredDisplayMessages,
    pinnwandFeedMessages,
    inboxOverviewEnabled,
    isPinnwandInboxMessage,
    inboxOverviewCategory,
    setInboxOverviewCategory,
    inboxOverviewUnreadCounts,
    hiddenInboxCount: hiddenInboxIds.size,
    inboxPartnerKey,
    setInboxPartnerKey,
    inboxDirectionFilter,
    setInboxDirectionFilter,
    inboxSourceFilter,
    setInboxSourceFilter,
    inboxChannelFiltersArmed,
    setInboxChannelFiltersArmed,
    inboxWireFiltersArmed,
    setInboxWireFiltersArmed,
    inboxPartnerFiltersArmed,
    setInboxPartnerFiltersArmed,
    inboxConversationGroupId,
    setInboxConversationGroupId,
    inboxWireFilter,
    setInboxWireFilter,
    inboxMediaFilter,
    setInboxMediaFilter,
    inboxPartnerOptions,
    inboxUnreadThreadOptions,
    isInboxMessageUnread,
    toggleProtokollMark,
    onHideInboxMessageLocal,
    onPurgeInboxMessageChain,
    toggleInboxSelection,
    selectAllVisibleInbox,
    clearInboxSelection,
    onHideAllVisibleLocal,
    onBulkHideSelected,
    onBulkPurgeSelected,
    onBulkMarkProtokollSelected,
    onBulkCopySelected,
    onBulkExportJsonSelected,
    onBulkHashSelected,
    selectedVisibleMessages,
    removeInboxPartnerFromQuickList,
    resetInboxViewFilters,
    inboxVisibilityHint,
  }
}
