'use client'

/**
 * Reine Zusammenstellung der Chat-Unterkomponenten; gesamte Logik liegt in `useChatViewCore`.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { toast } from 'sonner'
import { isCapacitorNativePlatform } from '@/frontend/lib/capacitor-platform'
import { OPEN_MESSENGER_INBOX_EVENT } from '@/frontend/hooks/use-chat-view-pending-handshakes'
import {
  ChatViewMobileBottomNav,
  type ChatViewMobileTab,
} from '@/frontend/components/chat-view-mobile-bottom-nav'
import { ChatViewSendPathCompact } from '@/frontend/components/chat-view-send-path-compact'
import { ChatViewInboxPanel, type ChatViewInboxPanelProps } from '@/frontend/components/chat-view-inbox-panel'
import { useChatViewInboxPanelProps } from '@/frontend/hooks/use-chat-view-inbox-panel-props'
import { ChatViewPackageIdBanner } from '@/frontend/components/chat-view-package-id-banner'
import { ChatViewEinsatzProfileBanner } from '@/frontend/components/chat-view-einsatz-profile-banner'
import { ChatViewSendPanel } from '@/frontend/components/chat-view-send-panel'
import { ChatViewChatHeader, type ChatViewVaultBannerActions } from '@/frontend/components/chat-view-chat-header'
import { ChatViewOfflineQueueStrip } from '@/frontend/components/chat-view-offline-queue-strip'
import { ChatViewPinnwandFeedPanel } from '@/frontend/components/chat-view-pinnwand-feed-panel'
import { ChatViewPinnwandInboxStrip } from '@/frontend/components/chat-view-pinnwand-inbox-strip'
import { ChatViewInboxUnreadThreadsStrip } from '@/frontend/components/chat-view-inbox-unread-threads-strip'
import {
  canPostToPinnwand,
  getMessengerPinnwandCapabilities,
} from '@/frontend/lib/messenger-pinnwand-capabilities'
import type { MessengerChatChannel } from '@/frontend/lib/messenger-chat-channel'
import {
  ChatViewTransportCard,
} from '@/frontend/components/chat-view-transport-card'
import { ChatViewSetupPanel } from '@/frontend/components/chat-view-setup-panel'
import { ChatViewGroupPanel } from '@/frontend/components/chat-view-group-panel'
import { ChatViewGroupSettingsSheet } from '@/frontend/components/chat-view-group-settings-sheet'
import { useChatViewEncryptedPartnerPanelProps } from '@/frontend/hooks/use-chat-view-encrypted-partner-panel-props'
import { useChatViewTransportCardProps } from '@/frontend/hooks/use-chat-view-transport-card-props'
import { ChatViewPhonebookSheet } from '@/frontend/components/chat-view-phonebook-sheet'
import { ContactAddAliasDialog } from '@/frontend/components/contact-add-alias-dialog'
import { isPinnwandChannel } from '@/frontend/lib/messenger-chat-channel'
import { ChatViewNotesTabPanel } from '@/frontend/components/chat-view-notes-tab-panel'
import { ChatViewContactSidebar } from '@/frontend/components/chat-view-contact-sidebar'
import { ChatViewContactDetailDialog } from '@/frontend/components/chat-view-contact-detail-dialog'
import { ChatViewMyWalletIdInline } from '@/frontend/components/chat-view-my-wallet-id-inline'
import { MessengerEntityInfoDialog } from '@/frontend/components/messenger-entity-info-dialog'
import { ChatViewMediaGallery } from '@/frontend/components/chat-view-media-gallery'
import { ChatViewMessengerSearch } from '@/frontend/components/chat-view-messenger-search'
import { resolveContactSidebarDisplayName } from '@/frontend/lib/conversation-sidebar-items'
import { lookupContactEntry, resolveSelfDisplayName } from '@/frontend/lib/contact-display'
import { readMessengerGroups } from '@/frontend/lib/messenger-group-store'
import { muteKeyForConversation } from '@/frontend/lib/inbox-chat-mute-key'
import {
  INBOX_CHAT_MUTE_PREFS_CHANGED,
  isChatMuted,
  toggleChatMuted,
} from '@/frontend/lib/inbox-chat-mute-prefs'
import {
  buildGroupInfoSections,
  buildTelegramAlarmInfoSections,
} from '@/frontend/lib/messenger-entity-info-model'
import {
  fetchTelegramIntegration,
  type TelegramIntegrationPublic,
} from '@/frontend/lib/api/telegram-integrations'
import { resolveTelegramAlarmGroupPartnerKey } from '@/frontend/lib/telegram-einsatz-group-target'
import {
  patchTelegramAlarmGroupMembershipChatId,
  readTelegramAlarmGroupMembership,
  TELEGRAM_ALARM_INBOX_PARTNER_KEY,
} from '@/frontend/lib/telegram-alarm-group-prefs'
import { ChatViewTelegramAlarmThreadBanner } from '@/frontend/components/chat-view-telegram-alarm-thread-banner'
import type { InboxSearchMessageHit } from '@/frontend/lib/inbox-unified-search'
import type { ChatViewCoreState } from '@/frontend/hooks/use-chat-view-core'
import type { ContactMeshEntryClient } from '@/frontend/lib/api'
import {
  applyPhonebookContactToComposer,
  parsePhonebookContact,
} from '@/frontend/lib/apply-phonebook-contact'
import {
  collectContactsForSendPath,
  formatAllRecipientsForSendPath,
  inboxPartnerKeyForContact,
  toggleComposerTelegramRecipient,
} from '@/frontend/lib/contact-send-path'
import {
  parseComposerIotaRecipientAddresses,
  toggleComposerIotaRecipientAddress,
} from '@/frontend/lib/composer-recipient-fields'
import { parseTelegramRecipientChatIds } from '@/frontend/lib/telegram-notify-pref'
import { resolveActiveSendPath } from '@/frontend/lib/messenger-channel-send-path'
import {
  conversationMenuChainToolsVisible,
  inboxToolbarToolsForSendPath,
} from '@/frontend/lib/send-path-inbox-source-filter'
import {
  contactHandshakeBadgeKind,
  contactHandshakeBadgeLabel,
  isContactHandshakeReady,
  resolveContactHandshakeStatus,
} from '@/frontend/lib/contact-handshake-ui'
import {
  canAccessEinsatzleitung,
  canCreateTeamMailbox,
  getMessengerUiCapabilities,
} from '@/frontend/lib/messenger-role-capabilities'
import { canCreateGroupCapability } from '@/frontend/lib/messenger-capability-gates'
import {
  LazyChatViewMorgPkgImportsSheet,
  LazyChatViewRelaySubmitButton,
} from '@/frontend/components/lazy/messenger-scope-b'
import { useMessengerClientExpertMode } from '@/frontend/hooks/use-messenger-client-expert-mode'
import { recordContactLastContacted, readContactFavorites, readHiddenContacts, toggleContactFavorite } from '@/frontend/lib/contact-phonebook-meta-store'
import { consumeDashboardSosPending, peekDashboardSosPending } from '@/frontend/lib/dashboard-sos-pending'
import { resolveDashboardEmergencyPartner } from '@/frontend/lib/resolve-dashboard-emergency-partner'
import { canFetchHandshakesViaDirectIota } from '@/frontend/lib/direct-iota-handshake-fetch'
import { hasCachedHandshakeOffers } from '@/frontend/lib/handshake-offers-cache'
import {
  PEER_KEY_RENEWAL_CONFIRM,
  renewDirectChatPeerEncryption,
} from '@/frontend/lib/peer-key-renewal'
import { getSendKeyEpochForRecipient } from '@/frontend/lib/direct-session-keys-archive'
import { useInboxBurnOnRead } from '@/frontend/hooks/use-inbox-burn-on-read'
import { isValidRecipient0x } from '@/frontend/lib/encrypted-recipient-handshake-status'
import type { PendingHandshakesPollState } from '@/frontend/hooks/use-chat-view-pending-handshakes'
import { useOfflineStatus } from '@/frontend/hooks/use-offline-status'
import { useChatViewSendPanelProps } from '@/frontend/hooks/use-chat-view-send-panel-props'
import { useChatViewSetupPanelProps } from '@/frontend/hooks/use-chat-view-setup-panel-props'
import { useChatViewPinnwandFeedPanelProps } from '@/frontend/hooks/use-chat-view-pinnwand-feed-panel-props'
import { buildComposeReplyTargets } from '@/frontend/hooks/build-compose-reply-targets'
import { useChatViewComposerBindings } from '@/frontend/hooks/use-chat-view-composer-bindings'
import { useChatViewPanelMessengerPorts } from '@/frontend/hooks/use-chat-view-panel-messenger-ports'
import { useChatViewShellProps } from '@/frontend/hooks/use-chat-view-shell-props'
import {
  posteingangTitleForSendPath,
  resolveChatHeaderContext,
} from '@/frontend/lib/resolve-chat-header-context'
import { pinnwandSidebarLabel } from '@/frontend/lib/pinnwand-display'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

export type ChatViewMainContentProps = ChatViewCoreState & {
  vaultBannerActions?: ChatViewVaultBannerActions
  onChannelModeChange?: (c: MessengerChatChannel) => void
  pendingHandshakes?: PendingHandshakesPollState
  phonebookNavRequest?: number
  onOpenSettings?: () => void
  suppressAppChrome?: boolean
}

export function ChatViewMainContent(c: ChatViewMainContentProps) {
  const {
    messengerPorts,
    vaultBannerActions,
    onChannelModeChange,
    pendingHandshakes,
    phonebookNavRequest,
    onOpenSettings,
  } = c
  const { burnOnReadEnabled, setBurnOnReadEnabled } = useInboxBurnOnRead()

  const {
    channelMode,
    isPrivate,
    isGroup,
    activeGroup,
    refreshMessengerGroups,
    role,
    myAddress,
    apiStatus,
    basisUnreachable,
    handshakeConnectedAddresses,
    directory,
    refreshContactDirectory,
    setMeshPlaintextNodeId,
    setMeshPlaintextToNodeEnabled,
    setMeshtasticChannelIndex,
    message,
    setMessage,
    recipient,
    setRecipient,
    partner,
    setPartner,
    encrypted,
    forcedTransport,
    setEncrypted,
    setForcedTransport,
    composerDelivery,
    setComposerDelivery,
    status,
    statusMsg,
    setStatus,
    setStatusMsg,
    selectInboxPartnerForSend,
    selectInboxConversationAll,
    selectInboxConversationPartner,
    selectInboxConversationGroup,
    inboxConversationGroupId,
    inboxPartnerKey,
    inboxPartnerFiltersArmed,
    inboxPartnerOptions,
    inboxOverviewChipsVisible,
    setInboxOverviewCategory,
    inboxOverviewUnreadCounts,
    composerSendPath,
    connectionStatusRead,
    contactDirectoryRead,
    inboxPanelRead,
    inboxPreviewRead,
    morgPkgArchive,
    meshSetup,
    inboxActions,
    packageExpert,
  } = useChatViewComposerBindings(messengerPorts)

  const { enabled: clientExpertMode } = useMessengerClientExpertMode()

  const [phonebookOpen, setPhonebookOpen] = useState(false)
  const [groupSettingsOpen, setGroupSettingsOpen] = useState(false)
  const [groupInfoOpen, setGroupInfoOpen] = useState(false)
  const [telegramAlarmInfoOpen, setTelegramAlarmInfoOpen] = useState(false)
  const [telegramIntegrationInfo, setTelegramIntegrationInfo] = useState<TelegramIntegrationPublic | null>(
    null
  )
  const [contactDetailAddress, setContactDetailAddress] = useState<string | null>(null)
  const [contactDetailOpen, setContactDetailOpen] = useState(false)
  const [telegramAlarmSelected, setTelegramAlarmSelected] = useState(false)
  const [messengerSearchQuery, setMessengerSearchQuery] = useState('')
  const isNativeMobile = isCapacitorNativePlatform()
  /** APK: Posteingang zuerst — PC zeigt Inbox in der Hauptspalte; Chats-Tab allein wirkte „leer“. */
  const [mobileTab, setMobileTab] = useState<ChatViewMobileTab>('inbox')
  useEffect(() => {
    if (phonebookOpen) refreshContactDirectory()
  }, [phonebookOpen, refreshContactDirectory])

  useEffect(() => {
    if (!isNativeMobile) return
    const onOpenInbox = () => setMobileTab('inbox')
    window.addEventListener(OPEN_MESSENGER_INBOX_EVENT, onOpenInbox)
    return () => window.removeEventListener(OPEN_MESSENGER_INBOX_EVENT, onOpenInbox)
  }, [isNativeMobile])

  useEffect(() => {
    if (phonebookNavRequest != null && phonebookNavRequest > 0) setPhonebookOpen(true)
  }, [phonebookNavRequest])

  const pendingHandshakeRefreshKey = `${[...handshakeConnectedAddresses].join('|')}|${apiStatus?.locked === true ? 'locked' : 'open'}`

  const composeReply = useMemo(
    () =>
      buildComposeReplyTargets({
        onChannelModeChange,
        setForcedTransport,
        setComposerDelivery,
        setPartner,
        setRecipient,
        setEncrypted,
        onComposerMailboxObjectIdChange: composerSendPath.onComposerMailboxObjectIdChange,
        setMeshtasticChannelIndex,
        setMeshPlaintextNodeId,
        setMeshPlaintextToNodeEnabled,
        selectInboxPartnerForSend,
        setMessage,
        refreshMessengerGroups,
      }),
    [
      onChannelModeChange,
      setForcedTransport,
      setComposerDelivery,
      setPartner,
      setRecipient,
      setEncrypted,
      composerSendPath.onComposerMailboxObjectIdChange,
      setMeshtasticChannelIndex,
      setMeshPlaintextNodeId,
      setMeshPlaintextToNodeEnabled,
      selectInboxPartnerForSend,
      setMessage,
      refreshMessengerGroups,
    ]
  )

  const { panelMessengerPorts, contactAliasDialog, replyPathChoiceDialog } = useChatViewPanelMessengerPorts({
    messengerPorts,
    myAddress,
    activeGroup,
    apiStatus,
    contactDirectory: directory,
    pendingHandshakes: c.pendingHandshakes,
    pendingHandshakesPoll: {
      enabled:
        !c.pendingHandshakes &&
        /^0x[a-fA-F0-9]{64}$/i.test(myAddress.trim()) &&
        (basisUnreachable !== true || hasCachedHandshakeOffers() || canFetchHandshakesViaDirectIota()),
      connectedAddresses: handshakeConnectedAddresses,
      refreshToken: pendingHandshakeRefreshKey,
      vaultLocked: apiStatus?.locked === true,
      basisUnreachable: basisUnreachable === true,
    },
    onChannelModeChange,
    setStatus,
    setStatusMsg,
    refreshContactDirectory,
    composeReply,
  })

  const iotaPathFocus = composerSendPath.iotaPathFocus === true

  const activeSendPath = useMemo(
    () => resolveActiveSendPath(composerDelivery, forcedTransport),
    [composerDelivery, forcedTransport]
  )

  const applyPhonebookContact = useCallback(
    (storageKey: string, entry: ContactMeshEntryClient) => {
      if (channelMode === 'pinnwand' && onChannelModeChange) onChannelModeChange('private')
      setTelegramAlarmSelected(false)
      const handshakeStatus = resolveContactHandshakeStatus({
        address: storageKey,
        connectedAddresses: handshakeConnectedAddresses,
        incomingOffers: panelMessengerPorts.handshakeOffersRead.pendingOffers,
        outgoingOffers: panelMessengerPorts.handshakeOffersRead.outgoingOffers,
      })
      const applied = applyPhonebookContactToComposer(
        storageKey,
        entry,
        {
          setPartner,
          setRecipient,
          setMeshPlaintextNodeId,
          setMeshPlaintextToNodeEnabled,
          setContactBleUuid: meshSetup.onContactBleUuidChange,
          selectInboxPartnerForSend: selectInboxConversationPartner,
          setEncrypted,
        },
        { handshakeReady: isContactHandshakeReady(handshakeStatus), activeSendPath }
      )
      recordContactLastContacted(applied.storageKey)
      setPhonebookOpen(false)
      const parts: string[] = []
      if (applied.iotaAddress) parts.push('IOTA')
      if (applied.telegramChatId) parts.push('Telegram')
      if (applied.meshNodeId) parts.push('Meshtastic')
      if (applied.mailboxObjectId) parts.push('Mailbox')
      toast.success(
        `${applied.label}: ${parts.length ? parts.join(', ') : 'Kontakt'} übernommen — ${activeSendPath === 'telegram' ? 'Telegram' : activeSendPath === 'mesh' ? 'Funk' : activeSendPath === 'adhoc' ? 'Ad-hoc' : 'Online'}.`
      )
      requestAnimationFrame(() => {
        document.getElementById('chat-composer-message')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      })
    },
    [
      channelMode,
      onChannelModeChange,
      setPartner,
      setRecipient,
      setMeshPlaintextNodeId,
      setMeshPlaintextToNodeEnabled,
      meshSetup.onContactBleUuidChange,
      selectInboxConversationPartner,
      handshakeConnectedAddresses,
      panelMessengerPorts.handshakeOffersRead.pendingOffers,
      panelMessengerPorts.handshakeOffersRead.outgoingOffers,
      setEncrypted,
      activeSendPath,
    ]
  )

  const uiCaps = useMemo(() => getMessengerUiCapabilities(apiStatus), [apiStatus])
  const pinnwandCaps = useMemo(
    () => getMessengerPinnwandCapabilities(apiStatus, role, channelMode, myAddress),
    [apiStatus, role, channelMode, myAddress]
  )
  const pinnwandPreviewMessages = inboxPreviewRead.pinnwandStripMessages
  const showInboxPackageExpert = uiCaps.showInboxPackageExpertMenu(clientExpertMode)
  /** Kanal-Tab „Pinnwand“ — eigener Feed, kein gemischter Posteingang. */
  const onPinnwandTab =
    channelMode != null && isPinnwandChannel(channelMode) && pinnwandCaps.configured
  const onNotesTab = channelMode === 'notes'
  const showConversationSidebar = !onNotesTab && (isPrivate || isGroup || onPinnwandTab)
  const useNativeMessengerTabs =
    isNativeMobile && showConversationSidebar && !onNotesTab && !onPinnwandTab

  const inChatThread = Boolean(
    inboxConversationGroupId ||
      telegramAlarmSelected ||
      (inboxPartnerFiltersArmed && inboxPartnerKey?.trim())
  )

  useEffect(() => {
    if (!onChannelModeChange || channelMode == null) return
    if (channelMode === 'pinnwand' && !pinnwandCaps.showChannelTab) {
      onChannelModeChange('private')
    }
  }, [channelMode, pinnwandCaps.showChannelTab, onChannelModeChange])

  useEffect(() => {
    if (!showInboxPackageExpert) return
    void packageExpert.refreshPackageIdSuggestions()
  }, [showInboxPackageExpert, packageExpert.refreshPackageIdSuggestions])

  const offlineStatus = useOfflineStatus({
    apiSnapshot: apiStatus,
    backendReachable: basisUnreachable ? false : true,
  })

  /** Nur Offline-Inbox-Fallback löschen — echte Sendefehler nicht sofort killen (war: alle errors weg). */
  useEffect(() => {
    if (basisUnreachable === true) return
    if (
      status === 'error' &&
      /Offline — (letzte Nachrichten|Basis nicht erreichbar)/.test(statusMsg)
    ) {
      setStatus('idle')
      setStatusMsg('')
    }
  }, [basisUnreachable, inboxActions.inboxFromCache, status, statusMsg, setStatus, setStatusMsg])

  useEffect(() => {
    if (!uiCaps.showAdhocTransport && forcedTransport === 'adhoc') {
      setForcedTransport('mesh')
      setEncrypted(false)
    }
  }, [uiCaps.showAdhocTransport, forcedTransport, setForcedTransport, setEncrypted])

  const applyPartnerAsSendRecipient = useCallback(() => {
    const a = partner.trim().toLowerCase()
    if (!/^0x[a-f0-9]{64}$/.test(a)) {
      toast.error('Gültige Empfänger-Wallet eingeben: 0x + 64 Hex.')
      return
    }
    setRecipient(a)
    selectInboxPartnerForSend(a)
    toast.success('Empfänger übernommen — Chat-Partner gesetzt.')
  }, [partner, setRecipient, selectInboxPartnerForSend])

  const {
    chatHeaderProps,
    offlineQueueStripProps,
    packageIdBannerProps,
    pinnwandInboxStripProps,
    phonebookShellProps,
    groupPanelDirectory,
    myDataPanelProps,
  } = useChatViewShellProps({
    messengerPorts: panelMessengerPorts,
    vaultBannerActions,
    offlineStatus,
    showAdhocTransport: uiCaps.showAdhocTransport,
    showPackageIdBanner: uiCaps.showPackageIdBanner,
    onOpenSettings,
    peeringQr: {
      onPeeringImported: ({ address }) => {
        const a = address.trim().toLowerCase()
        setPartner(a)
        setRecipient(a)
        selectInboxConversationPartner(a)
        toast.success('Peering übernommen — Partner im Chat gesetzt.')
      },
      onPeeringStatus: (msg) => toast.message(msg),
    },
  })

  const dashboardSosHandledRef = useRef(false)
  useEffect(() => {
    if (dashboardSosHandledRef.current) return
    const pendingPeek = peekDashboardSosPending()
    if (!pendingPeek) return
    const me = myAddress.trim()
    if (!/^0x[a-fA-F0-9]{64}$/i.test(me)) return
    if (apiStatus?.locked) return
    const pending = consumeDashboardSosPending()
    if (!pending) return
    dashboardSosHandledRef.current = true
    const emergencyPartner = resolveDashboardEmergencyPartner({ directory, myAddress: me })
    if (emergencyPartner) {
      setPartner(emergencyPartner)
      setRecipient(emergencyPartner)
      selectInboxConversationPartner(emergencyPartner)
    }
    setMessage(pending)
    const timer = window.setTimeout(() => {
      void messengerPorts.sendActions.onSend({
        emergencyWire: 'text',
        composerOverride: pending,
        emergencyPartnerOverride: emergencyPartner ?? undefined,
      })
    }, 400)
    return () => window.clearTimeout(timer)
  }, [
    apiStatus?.locked,
    directory,
    messengerPorts.sendActions,
    myAddress,
    selectInboxConversationPartner,
    setMessage,
    setPartner,
    setRecipient,
  ])

  const handleSelectSidebarNotes = useCallback(() => {
    setTelegramAlarmSelected(false)
    if (!onChannelModeChange) return
    // Toggle: Notizen ↔ Posteingang
    onChannelModeChange(channelMode === 'notes' ? 'private' : 'notes')
  }, [onChannelModeChange, channelMode])

  const inboxPanelProps = useChatViewInboxPanelProps({
    messengerPorts: panelMessengerPorts,
    showPinnwandPinActions: pinnwandCaps.configured && pinnwandCaps.canPost,
    onOpenPhonebook: () => setPhonebookOpen(true),
    showInboxIotaFilter: uiCaps.showInboxIotaFilter,
    showIotaExpertInboxActions: uiCaps.expertTools,
    pinnwandOverviewConfigured: pinnwandCaps.configured,
    showInboxPackageExpertMenu: showInboxPackageExpert,
    hidePartnerStrip: showConversationSidebar,
    hideOverviewChips:
      showConversationSidebar &&
      isPrivate &&
      inboxPartnerFiltersArmed &&
      Boolean(inboxPartnerKey?.trim()),
    onOpenNotes: onChannelModeChange ? handleSelectSidebarNotes : undefined,
    notesActive: onNotesTab,
  })

  const clearActiveDirectConversation = useCallback(() => {
    setTelegramAlarmSelected(false)
    selectInboxConversationAll()
    setPartner('')
    setRecipient('')
  }, [selectInboxConversationAll, setPartner, setRecipient])

  /** Sidebar „Adresse…“ neben Direktchats — leeres Empfängerfeld, Fokus Composer. */
  const handleWriteUnknownAddress = useCallback(() => {
    setTelegramAlarmSelected(false)
    if (
      (channelMode === 'pinnwand' || channelMode === 'notes' || channelMode === 'group') &&
      onChannelModeChange
    ) {
      onChannelModeChange('private')
    }
    selectInboxConversationAll()
    setPartner('')
    setRecipient('')
    toast.message('0x-Adresse eingeben', {
      description: 'Empfängerfeld unten — ohne Telefonbuch-Eintrag.',
    })
    window.requestAnimationFrame(() => {
      document.getElementById('chat-composer-iota-recipient')?.focus()
    })
  }, [
    channelMode,
    onChannelModeChange,
    selectInboxConversationAll,
    setPartner,
    setRecipient,
  ])

  const { encryptedPartnerPanelProps } = useChatViewEncryptedPartnerPanelProps({
    messengerPorts: panelMessengerPorts,
    activeGroupMemberAddresses: activeGroup?.memberAddresses,
    setStatusMsg,
  })

  const showPartnerSetupPanel =
    messengerPorts.composerSendPath.composerDelivery === 'chain' &&
    (messengerPorts.sendTransportRead.forcedTransport === 'mesh' ||
      messengerPorts.sendTransportRead.forcedTransport === 'adhoc') &&
    (messengerPorts.composerSendPath.channelMode === 'private' || messengerPorts.composerSendPath.isGroup)

  const transportCardProps = useChatViewTransportCardProps({
    messengerPorts: panelMessengerPorts,
    onOpenPartnerSetup: inboxActions.openPartnerSetupPanel,
    setStatus,
    setStatusMsg,
    encryptedPartnerPanelProps,
  })

  const setupPanelProps = useChatViewSetupPanelProps({ messengerPorts: panelMessengerPorts })

  const pinnwandFeedPanelProps = useChatViewPinnwandFeedPanelProps({
    messengerPorts: panelMessengerPorts,
    role,
    canPost: pinnwandCaps.canPost,
    unreadCount: inboxOverviewUnreadCounts?.lagebild ?? 0,
  })

  const handleSelectSidebarContact = useCallback(
    (address: string) => {
      setTelegramAlarmSelected(false)
      if (
        (channelMode === 'group' || channelMode === 'pinnwand' || channelMode === 'notes') &&
        onChannelModeChange
      ) {
        onChannelModeChange('private')
      }
      const entry = lookupContactEntry(directory, address) ?? { label: address }
      const inboxKey = inboxPartnerKeyForContact(address, entry)
      selectInboxConversationPartner(inboxKey)
      const handshakeStatus = resolveContactHandshakeStatus({
        address: inboxKey,
        connectedAddresses: handshakeConnectedAddresses,
        incomingOffers: panelMessengerPorts.handshakeOffersRead.pendingOffers,
        outgoingOffers: panelMessengerPorts.handshakeOffersRead.outgoingOffers,
      })
      applyPhonebookContactToComposer(
        address,
        entry,
        {
          setPartner,
          setRecipient,
          setMeshPlaintextNodeId,
          setMeshPlaintextToNodeEnabled,
          setContactBleUuid: meshSetup.onContactBleUuidChange,
          selectInboxPartnerForSend: selectInboxConversationPartner,
          setEncrypted,
        },
        { handshakeReady: isContactHandshakeReady(handshakeStatus), activeSendPath }
      )
    },
    [
      channelMode,
      onChannelModeChange,
      selectInboxConversationPartner,
      directory,
      setPartner,
      setRecipient,
      setMeshPlaintextNodeId,
      setMeshPlaintextToNodeEnabled,
      meshSetup.onContactBleUuidChange,
      handshakeConnectedAddresses,
      panelMessengerPorts.handshakeOffersRead.pendingOffers,
      panelMessengerPorts.handshakeOffersRead.outgoingOffers,
      setEncrypted,
      activeSendPath,
    ]
  )

  const handleSelectSidebarGroup = useCallback(
    (groupId: string) => {
      setTelegramAlarmSelected(false)
      if (onChannelModeChange) onChannelModeChange('group')
      selectInboxConversationGroup(groupId)
      refreshMessengerGroups()
    },
    [onChannelModeChange, selectInboxConversationGroup, refreshMessengerGroups]
  )

  const handleSelectSidebarTelegramAlarm = useCallback(async () => {
    if (onChannelModeChange) onChannelModeChange('private')
    setTelegramAlarmSelected(true)
    const res = await fetchTelegramIntegration()
    const integration = res.ok ? res : null
    if (integration?.einsatzGroupChatId?.trim()) {
      patchTelegramAlarmGroupMembershipChatId(integration.einsatzGroupChatId)
    }
    const partnerKey = resolveTelegramAlarmGroupPartnerKey(integration)
    if (partnerKey) {
      selectInboxConversationPartner(partnerKey)
      setComposerDelivery('telegram')
      setRecipient(partnerKey)
      setPartner(partnerKey)
      toast.message('Telegram-Alarmgruppe — Thread und Composer aktiv.')
      return
    }
    selectInboxConversationPartner(TELEGRAM_ALARM_INBOX_PARTNER_KEY)
    setComposerDelivery('telegram')
    toast.message(
      'Telegram-Alarmgruppe gewählt — Chat-ID fehlt noch beim Boss; Senden an „Alle“ erst nach Konfiguration.'
    )
  }, [
    onChannelModeChange,
    selectInboxConversationPartner,
    selectInboxConversationAll,
    setComposerDelivery,
    setRecipient,
    setPartner,
  ])

  const handleSelectSidebarSelf = useCallback(() => {
    setTelegramAlarmSelected(false)
    const a = myAddress.trim().toLowerCase()
    if (!/^0x[a-f0-9]{64}$/.test(a)) {
      toast.message('Keine eigene Wallet-Adresse — zuerst Tresor/Identität prüfen.')
      return
    }
    if (channelMode === 'group' || channelMode === 'pinnwand' || channelMode === 'notes') {
      if (onChannelModeChange) onChannelModeChange('private')
    }
    selectInboxConversationPartner(a)
    setPartner(a)
    setRecipient(a)
  }, [
    myAddress,
    channelMode,
    onChannelModeChange,
    selectInboxConversationPartner,
    setPartner,
    setRecipient,
  ])

  const handleSelectSidebarPinnwand = useCallback(() => {
    setTelegramAlarmSelected(false)
    if (onChannelModeChange) onChannelModeChange('pinnwand')
    setComposerDelivery('chain')
    setForcedTransport('internet')
  }, [onChannelModeChange, setComposerDelivery, setForcedTransport])

  const recipientComposerKeys = useMemo(() => {
    const keys = new Set<string>()
    if (activeSendPath === 'telegram') {
      const tgIds = new Set(parseTelegramRecipientChatIds(recipient))
      for (const [storageKey, entry] of Object.entries(directory)) {
        const c = parsePhonebookContact(storageKey, entry)
        if (c.telegramChatId && tgIds.has(c.telegramChatId)) {
          keys.add(storageKey.trim().toLowerCase())
        }
      }
      return keys
    }
    for (const a of parseComposerIotaRecipientAddresses(recipient, partner, false)) {
      keys.add(a)
    }
    return keys
  }, [activeSendPath, recipient, partner, directory])

  const handleToggleRecipientContact = useCallback(
    (address: string) => {
      const entry = lookupContactEntry(directory, address) ?? { label: address }
      const c = parsePhonebookContact(address, entry)
      if (activeSendPath === 'telegram') {
        if (!c.telegramChatId) {
          toast.message('Kein Telegram-Chat-ID für diesen Kontakt.')
          return
        }
        const r = toggleComposerTelegramRecipient(recipient, c.telegramChatId)
        setRecipient(r.recipient)
        toast.success(
          r.added
            ? `Telegram-Empfänger hinzugefügt (${r.count})`
            : `Telegram-Empfänger entfernt (${r.count})`
        )
        return
      }
      if (activeSendPath !== 'internet') {
        toast.message('Mehrere Empfänger: Sendepfad IOTA oder Telegram wählen.')
        return
      }
      if (!c.iotaAddress) {
        toast.message('Keine IOTA-Adresse für diesen Kontakt.')
        return
      }
      const r = toggleComposerIotaRecipientAddress(recipient, c.iotaAddress)
      setRecipient(r.recipient)
      if (r.count > 0) {
        const first = parseComposerIotaRecipientAddresses(r.recipient, '', false)[0]
        if (first) setPartner(first)
      }
      toast.success(
        r.added
          ? `IOTA-Empfänger hinzugefügt (${r.count}) — Verschlüsselt braucht Handshake je Adresse`
          : `IOTA-Empfänger entfernt (${r.count})`
      )
    },
    [activeSendPath, directory, recipient, setRecipient, setPartner]
  )

  const handleSelectSidebarAll = useCallback(() => {
    setTelegramAlarmSelected(false)
    /** Auch aus Gruppe → sonst bleibt Composer auf Team-Kanal, Posteingang wirkt wie „nur Gruppe“. */
    if (
      (channelMode === 'pinnwand' ||
        channelMode === 'notes' ||
        channelMode === 'group') &&
      onChannelModeChange
    ) {
      onChannelModeChange('private')
    }
    selectInboxConversationAll()
    const contacts = collectContactsForSendPath({
      directory,
      partnerOptions: inboxPartnerOptions,
      path: activeSendPath,
      hidden: readHiddenContacts(),
    })
    const formatted = formatAllRecipientsForSendPath(contacts, activeSendPath)
    setPartner(formatted.partner)
    setRecipient(formatted.recipient)
    setMeshPlaintextNodeId(formatted.meshPlaintextNodeId)
    setMeshPlaintextToNodeEnabled(formatted.meshPlaintextToNodeEnabled)
    if (contacts.length === 0) {
      toast.message('Keine Empfänger für diesen Sendepfad im Telefonbuch.')
      return
    }
    if (activeSendPath === 'telegram') {
      toast.success(`${contacts.length} Telegram-Empfänger eingetragen.`)
    } else if (activeSendPath === 'internet') {
      toast.success(
        `${contacts.length} IOTA-Adressen eingetragen — Verschlüsselt/Klartext im Composer wählen, Senden pro Empfänger.`
      )
    } else if (activeSendPath === 'mesh') {
      toast.success(`${contacts.length} Funk-Kontakte — Broadcast ohne Ziel-Node.`)
    } else {
      toast.success(`${contacts.length} Ad-hoc-Kontakte vorbereitet.`)
    }
  }, [
    selectInboxConversationAll,
    channelMode,
    onChannelModeChange,
    directory,
    inboxPartnerOptions,
    activeSendPath,
    setPartner,
    setRecipient,
    setMeshPlaintextNodeId,
    setMeshPlaintextToNodeEnabled,
  ])

  const handleOpenContactDetail = useCallback((address: string) => {
    setContactDetailAddress(address)
    setContactDetailOpen(true)
  }, [])

  const handleOpenGroupInfo = useCallback(() => {
    setGroupInfoOpen(true)
  }, [])

  const handleOpenTelegramAlarmInfo = useCallback(() => {
    setTelegramAlarmInfoOpen(true)
    void fetchTelegramIntegration().then((r) => {
      if (r.ok === false && !r.botTokenConfigured && !r.einsatzGroupChatId) return
      setTelegramIntegrationInfo(r)
    })
  }, [])

  const onViewConversationInfo = useCallback(() => {
    if (isGroup && inboxConversationGroupId) {
      handleOpenGroupInfo()
      return
    }
    if (telegramAlarmSelected) {
      handleOpenTelegramAlarmInfo()
      return
    }
    const peer =
      (inboxPartnerKey?.trim() || '') ||
      [recipient, partner].map((s) => (s || '').trim()).find(isValidRecipient0x) ||
      ''
    if (peer) handleOpenContactDetail(peer)
  }, [
    isGroup,
    inboxConversationGroupId,
    telegramAlarmSelected,
    inboxPartnerKey,
    recipient,
    partner,
    handleOpenGroupInfo,
    handleOpenTelegramAlarmInfo,
    handleOpenContactDetail,
  ])

  const { sendPanelProps } = useChatViewSendPanelProps({
    messengerPorts: panelMessengerPorts,
    activeGroup,
    expertTools: uiCaps.expertTools,
    pinnwandBroadcastAddress: pinnwandCaps.broadcastAddress,
    canPostToPinnwand: pinnwandCaps.canPost,
    vaultBannerActions,
    onOpenPhonebook:
      (isPrivate || isGroup) && !showConversationSidebar ? () => setPhonebookOpen(true) : undefined,
    onOpenGroupSettings: () => setGroupSettingsOpen(true),
    activeConversation:
      showConversationSidebar && (isPrivate || isGroup)
        ? {
            inboxPartnerKey: isPrivate ? inboxPartnerKey : null,
            inboxConversationGroupId: isGroup ? inboxConversationGroupId : null,
            inboxPartnerFiltersArmed,
            directory,
          }
        : undefined,
    onClearActiveDirectConversation: isPrivate ? clearActiveDirectConversation : undefined,
  })

  const activeGroupForInfo = useMemo(() => {
    if (!inboxConversationGroupId) return null
    return readMessengerGroups().find((g) => g.id === inboxConversationGroupId) ?? null
  }, [inboxConversationGroupId, groupInfoOpen, groupSettingsOpen])

  const groupInfoSections = useMemo(
    () =>
      activeGroupForInfo
        ? buildGroupInfoSections({
            group: activeGroupForInfo,
            packageId: apiStatus?.packageId,
          })
        : [],
    [activeGroupForInfo, apiStatus?.packageId]
  )

  const telegramAlarmInfoSections = useMemo(
    () =>
      buildTelegramAlarmInfoSections({
        membership: readTelegramAlarmGroupMembership(),
        integration: telegramIntegrationInfo,
      }),
    [telegramAlarmInfoOpen, telegramIntegrationInfo]
  )

  const handleRenewPeerEncryption = useCallback(
    async (peerOverride?: string) => {
      const peer = (peerOverride || inboxPartnerKey || recipient || partner || '').trim()
      if (!isValidRecipient0x(peer)) {
        toast.error('Schlüssel erneuern: zuerst einen 1:1-Partner (0x…) wählen.')
        return
      }
      if (!window.confirm(PEER_KEY_RENEWAL_CONFIRM)) return
      setEncrypted(true)
      setForcedTransport('internet')
      setComposerDelivery('chain')
      selectInboxPartnerForSend(peer)
      const result = await renewDirectChatPeerEncryption(peer, {
        onHandshake: (addr) => panelMessengerPorts.handshakeActions.onHandshakeForAddress(addr),
        myAddress: myAddress || undefined,
      })
      if (result.ok) {
        toast.success(
          `Session-Schlüssel erneuert (Epoch ${result.newEpoch}) — Handshake gesendet; Partner sollte antworten.`
        )
        window.setTimeout(() => void panelMessengerPorts.handshakeOffersRead.reload(), 3000)
      } else {
        toast.error(result.error)
      }
    },
    [
      inboxPartnerKey,
      recipient,
      partner,
      myAddress,
      setEncrypted,
      setForcedTransport,
      setComposerDelivery,
      selectInboxPartnerForSend,
      panelMessengerPorts.handshakeActions,
      panelMessengerPorts.handshakeOffersRead,
    ]
  )

  const handleSelectMessageHit = useCallback(
    (hit: InboxSearchMessageHit) => {
      if (hit.counterpartyAddress) {
        handleSelectSidebarContact(hit.counterpartyAddress)
      }
      setMessengerSearchQuery(messengerSearchQuery.trim() || hit.snippet.slice(0, 40))
      requestAnimationFrame(() => {
        document.getElementById(`inbox-msg-${hit.messageId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      })
    },
    [handleSelectSidebarContact, messengerSearchQuery]
  )

  const activeSelfSelected = useMemo(() => {
    const me = myAddress.trim().toLowerCase()
    if (!/^0x[a-f0-9]{64}$/.test(me)) return false
    return (
      inboxPartnerFiltersArmed &&
      !inboxConversationGroupId &&
      inboxPartnerKey?.trim().toLowerCase() === me
    )
  }, [myAddress, inboxPartnerKey, inboxPartnerFiltersArmed, inboxConversationGroupId])

  const activeConversationTitle = useMemo(() => {
    if (telegramAlarmSelected) {
      return readTelegramAlarmGroupMembership()?.label?.trim() || 'Einsatz-Alarmgruppe'
    }
    if (activeSelfSelected) return resolveSelfDisplayName(directory, myAddress)
    if (inboxConversationGroupId) {
      return readMessengerGroups().find((g) => g.id === inboxConversationGroupId)?.name ?? 'Gruppe'
    }
    if (inboxPartnerKey) {
      return resolveContactSidebarDisplayName(directory, inboxPartnerKey)
    }
    return null
  }, [
    telegramAlarmSelected,
    activeSelfSelected,
    inboxConversationGroupId,
    inboxPartnerKey,
    directory,
    myAddress,
  ])

  const activeConversationSubtitle = useMemo(() => {
    if (telegramAlarmSelected) {
      return 'Telegram · Hinweiskanal (kein Morgendrot-Gruppenchat)'
    }
    if (activeSelfSelected) {
      return 'Nachrichten an mich selbst'
    }
    if (inboxConversationGroupId) {
      const count =
        readMessengerGroups().find((g) => g.id === inboxConversationGroupId)?.memberAddresses.length ?? 0
      return `${count} Mitglieder`
    }
    if (!inboxPartnerKey) return undefined
    const handshakeLabel = contactHandshakeBadgeLabel(
      contactHandshakeBadgeKind(
        resolveContactHandshakeStatus({
          address: inboxPartnerKey,
          connectedAddresses: handshakeConnectedAddresses,
          incomingOffers: panelMessengerPorts.handshakeOffersRead.pendingOffers,
          outgoingOffers: panelMessengerPorts.handshakeOffersRead.outgoingOffers,
        })
      )
    )
    return handshakeLabel ?? inboxPartnerKey
  }, [
    telegramAlarmSelected,
    activeSelfSelected,
    inboxConversationGroupId,
    inboxPartnerKey,
    handshakeConnectedAddresses,
    panelMessengerPorts.handshakeOffersRead.pendingOffers,
    panelMessengerPorts.handshakeOffersRead.outgoingOffers,
  ])

  const sidebarHandshakeProps = useMemo(
    () => ({
      connectedAddresses: handshakeConnectedAddresses,
      incomingHandshakeOffers: panelMessengerPorts.handshakeOffersRead.pendingOffers,
      outgoingHandshakeOffers: panelMessengerPorts.handshakeOffersRead.outgoingOffers,
    }),
    [
      handshakeConnectedAddresses,
      panelMessengerPorts.handshakeOffersRead.pendingOffers,
      panelMessengerPorts.handshakeOffersRead.outgoingOffers,
    ]
  )

  const inboxMessages = panelMessengerPorts.inboxFeedRead.messages

  const showAllConversationsActive =
    !telegramAlarmSelected &&
    !onPinnwandTab &&
    (!inboxPartnerFiltersArmed || (!inboxPartnerKey && !inboxConversationGroupId))

  const chatHeaderContext = useMemo(
    () =>
      resolveChatHeaderContext({
        channelMode: channelMode ?? 'private',
        role,
        apiStatus,
        activeConversationTitle,
        activeConversationSubtitle,
        showAllConversationsActive,
        inboxConversationGroupId,
        activeSendPath,
        iotaPathFocus,
      }),
    [
      channelMode,
      role,
      apiStatus,
      activeConversationTitle,
      activeConversationSubtitle,
      showAllConversationsActive,
      inboxConversationGroupId,
      activeSendPath,
      iotaPathFocus,
    ]
  )

  const inboxHeading = useMemo(
    () =>
      posteingangTitleForSendPath({
        activeSendPath,
        iotaPathFocus,
      }),
    [activeSendPath, iotaPathFocus]
  )

  const conversationMuteKey = useMemo(() => {
    if (telegramAlarmSelected) return null
    const group = inboxConversationGroupId
      ? readMessengerGroups().find((g) => g.id === inboxConversationGroupId)
      : activeGroup
    return muteKeyForConversation({
      inboxPartnerKey,
      inboxConversationGroupId,
      teamMailboxObjectId: group?.teamMailboxObjectId,
      isPinnwand: onPinnwandTab || isPinnwandChannel(channelMode ?? 'private'),
    })
  }, [
    telegramAlarmSelected,
    inboxPartnerKey,
    inboxConversationGroupId,
    activeGroup,
    onPinnwandTab,
    channelMode,
  ])

  const [chatMuted, setChatMutedUi] = useState(false)
  useEffect(() => {
    const sync = () => {
      setChatMutedUi(conversationMuteKey ? isChatMuted(conversationMuteKey) : false)
    }
    sync()
    window.addEventListener(INBOX_CHAT_MUTE_PREFS_CHANGED, sync)
    return () => window.removeEventListener(INBOX_CHAT_MUTE_PREFS_CHANGED, sync)
  }, [conversationMuteKey])

  const handleToggleChatMute = useCallback(() => {
    if (!conversationMuteKey) return
    const next = toggleChatMuted(conversationMuteKey)
    setChatMutedUi(next)
    toast.success(next ? 'Eingangs-Ton für diesen Chat stumm.' : 'Eingangs-Ton für diesen Chat wieder an.')
  }, [conversationMuteKey])

  const mergedChatHeaderProps = useMemo(
    () => ({
      ...chatHeaderProps,
      conversationTitle: chatHeaderContext.title,
      conversationSubtitle: chatHeaderContext.subtitle,
      conversationIcon: chatHeaderContext.icon,
      /** Mit Sidebar: kein zweiter „Posteingang …“-Titel — Sendepfad bleibt. */
      hideTitleRow: showConversationSidebar,
      onOpenNotes: onChannelModeChange ? handleSelectSidebarNotes : undefined,
      suppressAppChrome: c.suppressAppChrome === true,
      chatMuted,
      onToggleChatMute: conversationMuteKey ? handleToggleChatMute : undefined,
      onRefreshStatus: async () => {
        await chatHeaderProps.onRefreshStatus?.()
        inboxPanelProps.onRefresh?.()
      },
    }),
    [
      chatHeaderProps,
      chatHeaderContext,
      showConversationSidebar,
      onChannelModeChange,
      handleSelectSidebarNotes,
      c.suppressAppChrome,
      inboxPanelProps.onRefresh,
      chatMuted,
      conversationMuteKey,
      handleToggleChatMute,
    ]
  )

  const pinnwandSidebarProps = useMemo(
    () =>
      pinnwandCaps.showChannelTab && activeSendPath === 'internet'
        ? {
            pinnwandLabel: pinnwandSidebarLabel(role, apiStatus),
            pinnwandUnreadCount: inboxOverviewUnreadCounts?.lagebild ?? 0,
            activePinnwandSelected: onPinnwandTab,
            onSelectPinnwand: handleSelectSidebarPinnwand,
          }
        : {},
    [
      pinnwandCaps.showChannelTab,
      activeSendPath,
      role,
      apiStatus,
      inboxOverviewUnreadCounts?.lagebild,
      onPinnwandTab,
      handleSelectSidebarPinnwand,
    ]
  )

  const activeTelegramAlarmSelected = telegramAlarmSelected

  const telegramAlarmPartnerKeyReady = useMemo(() => {
    if (!telegramAlarmSelected) return false
    const key = inboxPartnerKey?.trim().toLowerCase()
    return Boolean(key?.startsWith('tg:'))
  }, [telegramAlarmSelected, inboxPartnerKey])

  const openGroupSettings = useCallback(() => setGroupSettingsOpen(true), [])

  const groupHandshakeActions = useMemo(() => {
    if (!encryptedPartnerPanelProps?.onHandshakeForAddress) return null
    return {
      sending: encryptedPartnerPanelProps.sending,
      connectedAddresses: encryptedPartnerPanelProps.connectedAddresses ?? [],
      onHandshakeForAddress: encryptedPartnerPanelProps.onHandshakeForAddress,
      onConnectAcceptForAddress: encryptedPartnerPanelProps.onConnectAcceptForAddress,
    }
  }, [encryptedPartnerPanelProps])

  const groupSettingsSheetProps = useMemo(
    () => ({
      contactDirectory: groupPanelDirectory,
      forcedTransport,
      teamMailboxCreateAllowed: canCreateTeamMailbox(connectionStatusRead.apiStatus),
      groupCreateAllowed: canCreateGroupCapability(connectionStatusRead.apiStatus),
      onGroupsChanged: refreshMessengerGroups,
      onActivateGroup: handleSelectSidebarGroup,
      encrypted,
      onEncryptedChange: setEncrypted,
      handshake: groupHandshakeActions,
    }),
    [
      groupPanelDirectory,
      forcedTransport,
      connectionStatusRead.apiStatus,
      refreshMessengerGroups,
      handleSelectSidebarGroup,
      encrypted,
      setEncrypted,
      groupHandshakeActions,
    ]
  )

  const conversationMenuProps = useMemo((): ChatViewInboxPanelProps['conversationMenu'] => {
    if (!showConversationSidebar) return undefined

    const clearHistory = () => panelMessengerPorts.inboxActions.onHideAllVisibleLocal()
    const chainSecurity = conversationMenuChainToolsVisible({
      activeSendPath,
      iotaPathFocus,
    })
    const burnToggle = chainSecurity
      ? {
          enabled: burnOnReadEnabled,
          onEnabledChange: setBurnOnReadEnabled,
        }
      : undefined

    /** Info auch für Telegram-/Funk-Kontakte ohne 0x-Adresse. */
    const canOpenInfo = Boolean(
      (isGroup && inboxConversationGroupId) ||
        telegramAlarmSelected ||
        (inboxPartnerKey && inboxPartnerKey.trim().length > 0) ||
        [recipient, partner].map((s) => (s || '').trim()).some(isValidRecipient0x)
    )

    if (onPinnwandTab) {
      return {
        title: pinnwandSidebarLabel(role, apiStatus),
        subtitle: pinnwandCaps.canPost ? 'Team-Brett · posten erlaubt' : 'Team-Brett · nur Lesen',
        canClearHistory: false,
        canExport: false,
        onClearHistory: clearHistory,
        onCreateGroup: openGroupSettings,
        burnOnRead: burnToggle,
        showChainSecurityTools: chainSecurity,
        showRatchetExperiment: false,
      }
    }

    if (isGroup) {
      const hasActive = Boolean(inboxConversationGroupId && activeConversationTitle)
      return {
        title: hasActive ? (activeConversationTitle as string) : 'Gruppenchat',
        subtitle: hasActive ? activeConversationSubtitle : 'Gruppe wählen oder anlegen',
        canClearHistory: hasActive,
        canExport: false,
        onViewInfo: canOpenInfo ? onViewConversationInfo : undefined,
        onManageGroup: openGroupSettings,
        onCreateGroup: openGroupSettings,
        onClearHistory: clearHistory,
        burnOnRead: burnToggle,
        showChainSecurityTools: chainSecurity,
        showRatchetExperiment: false,
      }
    }

    if (telegramAlarmSelected) {
      return {
        title: activeConversationTitle ?? 'Einsatz-Alarmgruppe',
        subtitle: activeConversationSubtitle,
        canClearHistory: false,
        canExport: false,
        onViewInfo: onViewConversationInfo,
        onClearHistory: clearHistory,
        onCreateGroup: openGroupSettings,
        burnOnRead: burnToggle,
        showChainSecurityTools: chainSecurity,
        showRatchetExperiment: false,
      }
    }

    const renewPeer =
      (inboxPartnerKey && isValidRecipient0x(inboxPartnerKey) ? inboxPartnerKey : '') ||
      [recipient, partner].map((s) => (s || '').trim()).find(isValidRecipient0x) ||
      ''
    const canRenew = Boolean(renewPeer)
    const epoch = canRenew ? getSendKeyEpochForRecipient(renewPeer) : 0
    const partnerTitle =
      inboxPartnerFiltersArmed && activeConversationTitle
        ? activeConversationTitle
        : canRenew
          ? `Direktchat · ${renewPeer.slice(0, 10)}…`
          : 'Direktchat'
    const partnerSubtitle =
      inboxPartnerFiltersArmed && activeConversationSubtitle
        ? activeConversationSubtitle
        : canRenew
          ? 'Partner gesetzt'
          : undefined

    /** Immer Chat·Sicherheit mit Info, sobald Sidebar da — nicht nur bei chain/Filter. */
    return {
      title: partnerTitle,
      subtitle: partnerSubtitle,
      canClearHistory: true,
      canExport: false,
      onViewInfo: canOpenInfo ? onViewConversationInfo : undefined,
      onClearHistory: clearHistory,
      onCreateGroup: openGroupSettings,
      onRenewEncryptionKeys:
        chainSecurity && canRenew ? () => void handleRenewPeerEncryption(renewPeer) : undefined,
      renewEncryptionLabel:
        chainSecurity && canRenew ? `Schlüssel erneuern (Epoch ${epoch || 1})` : undefined,
      renewEncryptionHint:
        'Session-Epoch erhöhen — Forward Secrecy ab Rotation (nicht pro Nachricht). Alte Nachrichten bleiben lesbar.',
      burnOnRead: burnToggle,
      showChainSecurityTools: chainSecurity,
    }
  }, [
    showConversationSidebar,
    onPinnwandTab,
    role,
    apiStatus,
    pinnwandCaps.canPost,
    isGroup,
    telegramAlarmSelected,
    inboxConversationGroupId,
    activeConversationTitle,
    activeConversationSubtitle,
    openGroupSettings,
    onViewConversationInfo,
    activeSendPath,
    iotaPathFocus,
    inboxPartnerFiltersArmed,
    inboxPartnerKey,
    handleRenewPeerEncryption,
    burnOnReadEnabled,
    setBurnOnReadEnabled,
    recipient,
    partner,
    panelMessengerPorts.inboxActions,
  ])

  const composerBlock = (
    <section id="chat-composer-anchor" className="space-y-3 border-t border-border pt-4" aria-label="Nachricht verfassen">
      <ChatViewSendPanel {...sendPanelProps} />
    </section>
  )

  const sendPathProps = chatHeaderProps.sendPath

  const nativeHeaderProps = useMemo(
    () => ({
      ...mergedChatHeaderProps,
      compactNative: true,
      sendPath: sendPathProps ? { ...sendPathProps, visible: false } : null,
    }),
    [mergedChatHeaderProps, sendPathProps]
  )

  const showNativeComposerFooter = useNativeMessengerTabs

  const showNativeComposer =
    showNativeComposerFooter &&
    (mobileTab === 'inbox' || mobileTab === 'chats')

  const nativeComposerFooter = showNativeComposer ? (
    <div className="shrink-0 space-y-2 border-t border-border bg-background/98 px-2 pt-2 backdrop-blur-sm">
      {sendPathProps?.visible ? <ChatViewSendPathCompact {...sendPathProps} layout="grid" /> : null}
      {composerBlock}
    </div>
  ) : null

  const handleMobileBackToChatList = useCallback(() => {
    selectInboxConversationAll()
  }, [selectInboxConversationAll])

  const handleMobileSelectContact = useCallback(
    (address: string) => {
      handleSelectSidebarContact(address)
      setMobileTab('chats')
    },
    [handleSelectSidebarContact]
  )

  const handleMobileSelectGroup = useCallback(
    (groupId: string) => {
      handleSelectSidebarGroup(groupId)
      setMobileTab('chats')
    },
    [handleSelectSidebarGroup]
  )

  const mobileInboxUnreadBadge = inboxOverviewUnreadCounts?.alle ?? 0

  const sharedContactSidebar = (
    <ChatViewContactSidebar
      compactNative={useNativeMessengerTabs}
      directory={directory}
      partnerOptions={inboxPartnerOptions}
      activePartnerKey={inboxPartnerKey}
      activeGroupId={inboxConversationGroupId}
      activeTelegramAlarmSelected={activeTelegramAlarmSelected}
      showAllActive={showAllConversationsActive}
      searchQuery={messengerSearchQuery}
      activeSendPath={activeSendPath}
      iotaPathFocus={iotaPathFocus}
      onSelectAll={handleSelectSidebarAll}
      onWriteUnknownAddress={() => {
        handleWriteUnknownAddress()
        setMobileTab('chats')
      }}
      onSelectSelf={handleSelectSidebarSelf}
      activeSelfSelected={activeSelfSelected}
      onSelectContact={handleMobileSelectContact}
      onToggleRecipientContact={handleToggleRecipientContact}
      recipientComposerKeys={recipientComposerKeys}
      onSelectGroup={handleMobileSelectGroup}
      onSelectTelegramAlarmGroup={() => {
        void handleSelectSidebarTelegramAlarm()
        setMobileTab('chats')
      }}
      onOpenGroupSettings={openGroupSettings}
      onOpenContactDetail={handleOpenContactDetail}
      onOpenPhonebook={() => setPhonebookOpen(true)}
      myAddress={myAddress}
      selfProfile={{
        ...myDataPanelProps,
        packageId: apiStatus?.packageId,
        onOpenIotaSettings: onOpenSettings,
      }}
      {...pinnwandSidebarProps}
      {...sidebarHandshakeProps}
    />
  )

  const conversationBody = (
    <>
      {!onNotesTab && isGroup && !showConversationSidebar ? (
        <ChatViewGroupPanel
          contactDirectory={groupPanelDirectory}
          forcedTransport={forcedTransport}
          teamMailboxCreateAllowed={canCreateTeamMailbox(connectionStatusRead.apiStatus)}
          groupCreateAllowed={canCreateGroupCapability(connectionStatusRead.apiStatus)}
          onGroupsChanged={refreshMessengerGroups}
          onActivateGroup={handleSelectSidebarGroup}
          encrypted={encrypted}
          onEncryptedChange={setEncrypted}
          handshake={groupHandshakeActions}
        />
      ) : null}

      {!onNotesTab && pinnwandCaps.showInboxStrip ? (
        <ChatViewPinnwandInboxStrip
          messages={[...pinnwandPreviewMessages]}
          role={role}
          apiStatus={pinnwandInboxStripProps.apiStatus}
          contactDirectory={pinnwandInboxStripProps.contactDirectory}
          unreadCount={pinnwandInboxStripProps.unreadCount}
          onOpenFullPinnwand={
            onChannelModeChange ? () => onChannelModeChange('pinnwand') : undefined
          }
        />
      ) : null}

      {isPrivate && uiCaps.showPackageIdBanner && !useNativeMessengerTabs ? (
        <ChatViewPackageIdBanner {...packageIdBannerProps} />
      ) : null}

      {isPrivate && !useNativeMessengerTabs ? <ChatViewEinsatzProfileBanner /> : null}

      {!showConversationSidebar && channelMode === 'private' && composerDelivery === 'chain' && !useNativeMessengerTabs ? (
        <ChatViewTransportCard {...transportCardProps} />
      ) : null}

      {showPartnerSetupPanel ? (
        /** shrink-0 + max-h sitzen im Panel — Spalte 70vh behält Platz für Posteingang. */
        <ChatViewSetupPanel {...setupPanelProps} />
      ) : null}

      {contactAliasDialog.open ? <ContactAddAliasDialog {...contactAliasDialog} /> : null}

      {showConversationSidebar && !useNativeMessengerTabs ? (
        <ChatViewContactSidebar
          className="lg:hidden"
          directory={directory}
          partnerOptions={inboxPartnerOptions}
          activePartnerKey={inboxPartnerKey}
          activeGroupId={inboxConversationGroupId}
          activeTelegramAlarmSelected={activeTelegramAlarmSelected}
          showAllActive={showAllConversationsActive}
          searchQuery={messengerSearchQuery}
          activeSendPath={activeSendPath}
      iotaPathFocus={iotaPathFocus}
          onSelectAll={handleSelectSidebarAll}
          onWriteUnknownAddress={handleWriteUnknownAddress}
          onSelectSelf={handleSelectSidebarSelf}
          activeSelfSelected={activeSelfSelected}
          onSelectContact={handleSelectSidebarContact}
          onToggleRecipientContact={handleToggleRecipientContact}
          recipientComposerKeys={recipientComposerKeys}
          onSelectGroup={handleSelectSidebarGroup}
          onSelectTelegramAlarmGroup={handleSelectSidebarTelegramAlarm}
          onOpenGroupSettings={openGroupSettings}
          onOpenContactDetail={handleOpenContactDetail}
          onOpenPhonebook={() => setPhonebookOpen(true)}
          myAddress={myAddress}
          selfProfile={{
        ...myDataPanelProps,
        packageId: apiStatus?.packageId,
        onOpenIotaSettings: onOpenSettings,
      }}
      {...pinnwandSidebarProps}
          {...sidebarHandshakeProps}
        />
      ) : null}

      {onNotesTab ? (
        <ChatViewNotesTabPanel />
      ) : onPinnwandTab ? (
        <>
          <ChatViewPinnwandFeedPanel
            {...pinnwandFeedPanelProps}
            showPinnwandPinActions={pinnwandCaps.configured && pinnwandCaps.canPost}
          />
          {composerBlock}
        </>
      ) : useNativeMessengerTabs ? null : (
        <>
          {!showConversationSidebar &&
          inboxOverviewChipsVisible &&
          (inboxPanelRead.inboxUnreadThreadOptions?.length ?? 0) > 0 ? (
            <ChatViewInboxUnreadThreadsStrip
              threads={[...(inboxPanelRead.inboxUnreadThreadOptions ?? [])]}
              onOpenThread={(address) => {
                setInboxOverviewCategory('direkt')
                selectInboxPartnerForSend(address)
              }}
            />
          ) : null}

          {telegramAlarmSelected ? (
            <ChatViewTelegramAlarmThreadBanner partnerKeyReady={telegramAlarmPartnerKeyReady} />
          ) : null}

          <ChatViewInboxPanel
            {...inboxPanelProps}
            hidePartnerStrip={showConversationSidebar}
            inboxSearchQuery={messengerSearchQuery}
            conversationMenu={conversationMenuProps}
            inboxHeading={inboxHeading}
            className={
              showConversationSidebar
                ? 'flex min-h-0 flex-1 flex-col overflow-hidden'
                : undefined
            }
            /** Sidebar: Liste füllt die feste Spaltenhöhe; Composer darunter (kein Overlap). */
            messageListMaxClassName={
              showConversationSidebar ? 'min-h-0 flex-1 overflow-y-auto' : undefined
            }
          />

          {/* Ohne Sidebar: Composer unter dem Posteingang. Mit Sidebar: volle Breite unter beiden Spalten. */}
          {!showConversationSidebar ? (
            <div className="relative z-10 mt-3 shrink-0 border-t border-border bg-background pt-3">
              {composerBlock}
            </div>
          ) : null}
        </>
      )}

      {morgPkgArchive.open ? (
        <LazyChatViewMorgPkgImportsSheet
          open={morgPkgArchive.open}
          onOpenChange={morgPkgArchive.setOpen}
          records={[...morgPkgArchive.records]}
          contactDirectory={contactDirectoryRead.directory}
          onRemove={morgPkgArchive.remove}
          onForwardItem={morgPkgArchive.onForwardItem}
        />
      ) : null}
    </>
  )

  return (
    <>
      {useNativeMessengerTabs ? (
        <div className="flex h-[100dvh] max-h-[100dvh] flex-col overflow-hidden">
          <div className="shrink-0 space-y-2 px-2 pt-1">
            <ChatViewChatHeader {...nativeHeaderProps} />

            {uiCaps.showProminentOfflineQueueBanner ? (
              <ChatViewOfflineQueueStrip {...offlineQueueStripProps} />
            ) : null}

            {mobileTab === 'chats' && inChatThread ? (
              <div className="flex items-center gap-2 border-b border-border/60 px-1 pb-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-9 shrink-0 px-2"
                  onClick={handleMobileBackToChatList}
                >
                  <ChevronLeft className="mr-0.5 h-4 w-4" aria-hidden />
                  Chats
                </Button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{activeConversationTitle ?? 'Chat'}</p>
                  {activeConversationSubtitle ? (
                    <p className="truncate text-[11px] text-muted-foreground">{activeConversationSubtitle}</p>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2">
            {mobileTab === 'chats' && !inChatThread ? (
              <>
                <ChatViewMessengerSearch
                  directory={directory}
                  partnerOptions={inboxPartnerOptions}
                  messages={inboxMessages}
                  myAddress={myAddress}
                  query={messengerSearchQuery}
                  onQueryChange={setMessengerSearchQuery}
                  activeSendPath={activeSendPath}
                  onSelectContact={handleMobileSelectContact}
                  onSelectGroup={handleMobileSelectGroup}
                  onSelectTelegramAlarmGroup={() => {
                    void handleSelectSidebarTelegramAlarm()
                    setMobileTab('chats')
                  }}
                  onSelectMessageHit={(hit) => {
                    handleSelectMessageHit(hit)
                    setMobileTab('chats')
                  }}
                  {...sidebarHandshakeProps}
                />
                {sharedContactSidebar}
              </>
            ) : null}

            {mobileTab === 'chats' && inChatThread ? (
              <>
                {telegramAlarmSelected ? (
                  <ChatViewTelegramAlarmThreadBanner partnerKeyReady={telegramAlarmPartnerKeyReady} />
                ) : null}
                <ChatViewInboxPanel
                  {...inboxPanelProps}
                  hidePartnerStrip
                  inboxSearchQuery={messengerSearchQuery}
                  conversationMenu={conversationMenuProps}
                  inboxHeading={inboxHeading}
                />
              </>
            ) : null}

            {mobileTab === 'inbox' ? (
              <>
                <ChatViewMessengerSearch
                  className="mb-2"
                  directory={directory}
                  partnerOptions={inboxPartnerOptions}
                  messages={inboxMessages}
                  myAddress={myAddress}
                  query={messengerSearchQuery}
                  onQueryChange={setMessengerSearchQuery}
                  activeSendPath={activeSendPath}
                  placeholder="Posteingang durchsuchen…"
                  onSelectContact={handleMobileSelectContact}
                  onSelectGroup={handleMobileSelectGroup}
                  onSelectTelegramAlarmGroup={() => {
                    void handleSelectSidebarTelegramAlarm()
                    setMobileTab('chats')
                  }}
                  onSelectMessageHit={(hit) => {
                    handleSelectMessageHit(hit)
                    setMobileTab('chats')
                  }}
                  {...sidebarHandshakeProps}
                />
                {inboxOverviewChipsVisible && (inboxPanelRead.inboxUnreadThreadOptions?.length ?? 0) > 0 ? (
                  <ChatViewInboxUnreadThreadsStrip
                    threads={[...(inboxPanelRead.inboxUnreadThreadOptions ?? [])]}
                    onOpenThread={(address) => {
                      setInboxOverviewCategory('direkt')
                      selectInboxPartnerForSend(address)
                    }}
                  />
                ) : null}
                {telegramAlarmSelected ? (
                  <ChatViewTelegramAlarmThreadBanner partnerKeyReady={telegramAlarmPartnerKeyReady} />
                ) : null}
                <ChatViewInboxPanel
                  {...inboxPanelProps}
                  hidePartnerStrip={false}
                  inboxSearchQuery={messengerSearchQuery}
                  conversationMenu={conversationMenuProps}
                  inboxHeading={inboxHeading}
                />
              </>
            ) : null}

            {mobileTab === 'contacts' ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 px-1">
                  <p className="text-sm font-semibold text-foreground">Direktchats</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setPhonebookOpen(true)}
                    title="Telefonbuch — anlegen, bearbeiten, importieren"
                  >
                    Telefonbuch
                  </Button>
                </div>
                {sharedContactSidebar}
              </div>
            ) : null}
          </div>

          {nativeComposerFooter}

          <ChatViewMobileBottomNav
            embedded
            active={mobileTab}
            onChange={setMobileTab}
            inboxUnreadCount={mobileInboxUnreadBadge}
          />
        </div>
      ) : (
      <div className={isNativeMobile ? 'space-y-3' : showConversationSidebar ? 'space-y-3' : 'space-y-6'}>
        <ChatViewChatHeader
          {...(isNativeMobile ? nativeHeaderProps : mergedChatHeaderProps)}
        />

        {uiCaps.showProminentOfflineQueueBanner ? (
          <ChatViewOfflineQueueStrip {...offlineQueueStripProps} />
        ) : null}

        {showConversationSidebar ? (
          <div className="space-y-2">
            <ChatViewMessengerSearch
              directory={directory}
              partnerOptions={inboxPartnerOptions}
              messages={inboxMessages}
              myAddress={myAddress}
              query={messengerSearchQuery}
              onQueryChange={setMessengerSearchQuery}
              activeSendPath={activeSendPath}
              onSelectContact={handleSelectSidebarContact}
              onSelectGroup={handleSelectSidebarGroup}
              onSelectTelegramAlarmGroup={handleSelectSidebarTelegramAlarm}
              onSelectMessageHit={handleSelectMessageHit}
              {...sidebarHandshakeProps}
            />
            <div className="grid gap-3 lg:grid-cols-[minmax(240px,280px)_minmax(0,1fr)] lg:items-stretch">
              <ChatViewContactSidebar
                className="hidden h-[min(70vh,44rem)] overflow-hidden lg:flex"
                directory={directory}
                partnerOptions={inboxPartnerOptions}
                activePartnerKey={inboxPartnerKey}
                activeGroupId={inboxConversationGroupId}
                activeTelegramAlarmSelected={activeTelegramAlarmSelected}
                showAllActive={showAllConversationsActive}
                searchQuery={messengerSearchQuery}
                activeSendPath={activeSendPath}
                iotaPathFocus={iotaPathFocus}
                onSelectAll={handleSelectSidebarAll}
                onWriteUnknownAddress={handleWriteUnknownAddress}
                onSelectSelf={handleSelectSidebarSelf}
                activeSelfSelected={activeSelfSelected}
                onSelectContact={handleSelectSidebarContact}
                onToggleRecipientContact={handleToggleRecipientContact}
                recipientComposerKeys={recipientComposerKeys}
                onSelectGroup={handleSelectSidebarGroup}
                onSelectTelegramAlarmGroup={handleSelectSidebarTelegramAlarm}
                onOpenGroupSettings={openGroupSettings}
                onOpenContactDetail={handleOpenContactDetail}
                onOpenPhonebook={() => setPhonebookOpen(true)}
                myAddress={myAddress}
                selfProfile={{
                  ...myDataPanelProps,
                  packageId: apiStatus?.packageId,
                  onOpenIotaSettings: onOpenSettings,
                }}
                {...pinnwandSidebarProps}
                {...sidebarHandshakeProps}
              />
              <div className="flex h-[min(70vh,44rem)] min-w-0 flex-col overflow-hidden">
                {conversationBody}
              </div>
            </div>
            {!onNotesTab && !onPinnwandTab ? (
              <div className="relative z-10 mt-3 shrink-0 border-t border-border bg-background pt-3">
                {composerBlock}
              </div>
            ) : null}
          </div>
        ) : (
          <div className={isNativeMobile ? 'space-y-3' : 'space-y-8'}>{conversationBody}</div>
        )}
      </div>
      )}

      {contactDetailOpen ? (
      <ChatViewContactDetailDialog
        open={contactDetailOpen}
        onOpenChange={setContactDetailOpen}
        address={contactDetailAddress}
        entry={contactDetailAddress ? lookupContactEntry(directory, contactDetailAddress) : undefined}
        directory={directory}
        messages={inboxMessages}
        myAddress={myAddress}
        packageId={apiStatus?.packageId}
        connectedAddresses={phonebookShellProps.connectedAddresses}
        selfWalletPanel={
          contactDetailAddress &&
          myAddress.trim() &&
          contactDetailAddress.trim().toLowerCase() === myAddress.trim().toLowerCase() ? (
            <ChatViewMyWalletIdInline
              {...myDataPanelProps}
              variant="panel"
              hideTelegram
              hideAddress
              peeringCollapsed
            />
          ) : undefined
        }
        onInsertVisitenkarteMessage={
          contactDetailAddress &&
          myAddress.trim() &&
          contactDetailAddress.trim().toLowerCase() === myAddress.trim().toLowerCase()
            ? (text) => {
                setMessage(text)
                setContactDetailOpen(false)
                toast.message('Visitenkarte im Composer — Empfänger prüfen und senden.')
              }
            : undefined
        }
        isFavorite={
          contactDetailAddress ? readContactFavorites().has(contactDetailAddress.trim().toLowerCase()) : false
        }
        onToggleFavorite={() => {
          if (!contactDetailAddress) return
          toggleContactFavorite(contactDetailAddress)
        }}
        onEdit={() => setPhonebookOpen(true)}
        onShowQr={() => undefined}
        onRemove={() => setPhonebookOpen(true)}
        onSelectForMessenger={() => {
          if (!contactDetailAddress) return
          handleSelectSidebarContact(contactDetailAddress)
          setContactDetailOpen(false)
        }}
        onFocusMessage={(messageId) => {
          if (contactDetailAddress) handleSelectSidebarContact(contactDetailAddress)
          setContactDetailOpen(false)
          requestAnimationFrame(() => {
            document.getElementById(`inbox-msg-${messageId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
          })
        }}
      />
      ) : null}

      {groupInfoOpen ? (
        <MessengerEntityInfoDialog
          open={groupInfoOpen}
          onOpenChange={setGroupInfoOpen}
          title={activeGroupForInfo?.name ? `Info · ${activeGroupForInfo.name}` : 'Gruppen-Info'}
          description="Mitglieder + Team-Postfach-ID hier (Chat) — ohne Settings→IOTA. Secrets nur Status; Bearbeiten: „Gruppe verwalten“."
          sections={groupInfoSections}
          primaryAction={{
            label: 'Gruppe verwalten…',
            onClick: () => {
              setGroupInfoOpen(false)
              openGroupSettings()
            },
          }}
        >
          <ChatViewMediaGallery
            messages={messengerPorts.inboxFeedRead.messages}
            loadMessages={messengerPorts.inboxExportActions.loadMessagesForMediaExport}
            compact
            onStatus={(msg) => {
              setStatus('success')
              setStatusMsg(msg)
              setTimeout(() => setStatus('idle'), 7000)
            }}
          />
        </MessengerEntityInfoDialog>
      ) : null}

      {telegramAlarmInfoOpen ? (
        <MessengerEntityInfoDialog
          open={telegramAlarmInfoOpen}
          onOpenChange={setTelegramAlarmInfoOpen}
          title="Info · Einsatz-Alarmgruppe"
          description="Bot-, Gruppen- und Chat-IDs. Token-Klartext nur in den Einstellungen."
          sections={telegramAlarmInfoSections}
          primaryAction={
            onOpenSettings
              ? {
                  label: 'Telegram-Einstellungen…',
                  onClick: () => {
                    setTelegramAlarmInfoOpen(false)
                    onOpenSettings()
                  },
                }
              : undefined
          }
        >
          <ChatViewMediaGallery
            messages={messengerPorts.inboxFeedRead.messages}
            loadMessages={messengerPorts.inboxExportActions.loadMessagesForMediaExport}
            compact
            onStatus={(msg) => {
              setStatus('success')
              setStatusMsg(msg)
              setTimeout(() => setStatus('idle'), 7000)
            }}
          />
        </MessengerEntityInfoDialog>
      ) : null}

      {(isPrivate || isGroup || onPinnwandTab) && phonebookOpen ? (
        <ChatViewPhonebookSheet
          open={phonebookOpen}
          onOpenChange={setPhonebookOpen}
          directory={phonebookShellProps.directory}
          refreshContactDirectory={refreshContactDirectory}
          connectedAddresses={phonebookShellProps.connectedAddresses}
          onSelectContact={applyPhonebookContact}
          teamMailboxCreateAllowed={canCreateTeamMailbox(connectionStatusRead.apiStatus)}
          allowInitialProfileImport={canAccessEinsatzleitung(role)}
          apiStatus={connectionStatusRead.apiStatus ?? null}
          onOpenSettings={onOpenSettings}
          setStatusMsg={(msg) => {
            setStatus('success')
            setStatusMsg(msg)
            setTimeout(() => setStatus('idle'), 5000)
          }}
        />
      ) : null}

      {uiCaps.expertTools ? <LazyChatViewRelaySubmitButton hideMenuTrigger /> : null}

      {groupSettingsOpen ? (
      <ChatViewGroupSettingsSheet
        open={groupSettingsOpen}
        onOpenChange={setGroupSettingsOpen}
        {...groupSettingsSheetProps}
      />
      ) : null}

      {replyPathChoiceDialog.open ? (
      <Dialog open={replyPathChoiceDialog.open} onOpenChange={(open) => !open && replyPathChoiceDialog.onClose()}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Antworten — Sendeweg wählen</DialogTitle>
            <DialogDescription>
              Diese Nachricht kam über mehrere Wege an. Welchen Pfad soll der Composer übernehmen?
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2 pt-1">
            {replyPathChoiceDialog.variants.map((variant) => (
              <Button
                key={variant.id}
                type="button"
                variant="outline"
                className="h-auto justify-start px-3 py-2.5 text-left"
                onClick={() => replyPathChoiceDialog.onSelect(variant)}
              >
                <span className="font-semibold">{variant.label}</span>
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      ) : null}
    </>
  )
}

