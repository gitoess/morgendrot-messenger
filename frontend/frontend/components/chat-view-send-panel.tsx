'use client'

/**
 * Composer: Empfänger (Klartext), Anhänge, Text, LoRa→Online-Fallback-Banner, Senden + Status.
 * Sendelogik bleibt im Hook (`useChatViewSendFlow`); dieses Panel ist reine Orchestrierung der bestehenden UI-Blöcke.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import {
  AlertCircle,
  BookUser,
  Camera,
  Check,
  EyeOff,
  KeyRound,
  ListOrdered,
  Lock,
  Mic,
  RefreshCw,
  Send,
} from 'lucide-react'
import { ChatComposerEmojiPicker } from '@/frontend/components/chat-composer-emoji-picker'
import { ChatViewComposerPlusMenu } from '@/frontend/components/chat-view-composer-plus-menu'
import { cn } from '@/lib/utils'
import {
  needsComposerIotaAddress,
  needsComposerMailboxUi,
  needsComposerTelegramId,
  showComposerRecipientRow,
  type ComposerDeliveryChannel,
} from '@/frontend/lib/composer-delivery-channel'
import { contactReachableOnSendPath } from '@/frontend/lib/contact-send-path'
import type { ActiveSendPath } from '@/frontend/lib/messenger-channel-send-path'
import {
  parseComposerIotaRecipientAddresses,
  resolveComposerIotaAddress,
  resolveComposerIotaFieldValue,
  describeMissingComposerIotaRecipient,
  resolveComposerKlartextIotaAddress,
  sanitizeComposerAddressInput,
  resolveComposerTelegramChatIds,
} from '@/frontend/lib/composer-recipient-fields'
import { telegramRecipientToComposerDisplay } from '@/frontend/lib/telegram-notify-pref'
import { ChatViewAttachmentBar } from '@/frontend/components/chat-view-attachment-bar'
import { ChatViewVoiceRecord } from '@/frontend/components/chat-view-voice-record'
import type { ApiStatus, ContactMeshEntryClient } from '@/frontend/lib/api'
import { isStandaloneMessengerWithoutBasis } from '@/frontend/lib/dashboard-basis-offline-hint'
import { getDirectIotaSessionSigner } from '@/frontend/lib/direct-iota-mnemonic-session'
import {
  isPrivacySoftLocked,
  PRIVACY_SOFT_LOCK_CHANGED_EVENT,
} from '@/frontend/lib/privacy-soft-lock'
import {
  isMessengerSessionKeysReady,
  shouldBlockSendForMissingSessionKeys,
} from '@/frontend/lib/messenger-session-keys-ready'
import { ChatViewContactSendMailboxSelect } from '@/frontend/components/chat-view-contact-send-mailbox-select'
import { getDirectMailboxChainSnapshot } from '@/frontend/lib/direct-iota-chain-context'
import {
  cacheServerMailboxObjectId,
  readCachedServerMailboxObjectId,
} from '@/frontend/lib/my-private-mailbox-store'
import { ChatViewEncryptedRecipientHandshakeBar } from '@/frontend/components/chat-view-encrypted-recipient-handshake-bar'
import {
  ChatViewActiveConversationBar,
  type ChatViewActiveConversationBarProps,
} from '@/frontend/components/chat-view-active-conversation-bar'
import { ChatViewEncryptionModeToggle } from '@/frontend/components/chat-view-encryption-mode-toggle'
import { ChatViewEncryptionContextHint } from '@/frontend/components/chat-view-encryption-context-hint'
import { PassphraseProtectComposerToggle } from '@/frontend/components/chat-view-passphrase-protect-toggle'
import { ChatViewDiskretToggle } from '@/frontend/components/chat-view-diskret-toggle'
import {
  readPassphraseProtectEnabled,
  readPassphraseZeitkapselModeEnabled,
  writePassphraseProtectEnabled,
  writePassphraseZeitkapselModeEnabled,
  PASSPHRASE_MESSAGE_VAULT_CHANGED_EVENT,
} from '@/frontend/lib/passphrase-message-local-store'
import {
  DISKRET_SEND_CHANGED_EVENT,
  readDiskretSendEnabled,
  writeDiskretSendEnabled,
} from '@/frontend/lib/diskret-send-pref'
import { hasTeamBroadcastKey } from '@/frontend/lib/team-broadcast-key-store'
import { GROUP_ENCRYPTED_TEAM_BROADCAST_PENDING_MSG } from '@/frontend/lib/group-team-broadcast'
import {
  encryptedHandshakeStatusLabel,
  type EncryptedRecipientHandshakeStatus,
} from '@/frontend/lib/encrypted-recipient-handshake-status'
import type { MessagingPersistenceMode } from '@/frontend/lib/messaging-persistence-mode'
import {
  CHAT_MESH_LORA_IMAGES_HINT,
  CHAT_PATH4_SELF_ARCHIVE_HINT,
  isLoRaMeshTransport,
  MESH_PLAINTEXT_MAX_CHARS,
} from '@/frontend/lib/chat-view-messenger-transport'
import { MORG_LORA_RETRY_EVENT } from '@/frontend/lib/morg-lora-retry-wire'
import { toast } from 'sonner'
import { osDictationHint } from '@/frontend/lib/speech-recognition-de'
import {
  canUseLocalWhisperStt,
  LOCAL_STT_MAX_MS,
  startLocalSttRecording,
  transcribeGermanPcm,
  type LocalSttRecordingHandle,
} from '@/frontend/lib/local-whisper-stt'
import { parseMeshtasticNodeIdToNumber } from '@/frontend/lib/meshtastic-node-id'
import {
  meshtasticVisibleNodeLabel,
  type MeshtasticVisibleNode,
} from '@/frontend/lib/meshtastic-visible-nodes'
import { meshtasticRadioChannelLabel } from '@/frontend/lib/meshtastic-radio-channels'
import { filterMeshtasticVisibleNodes } from '@/frontend/lib/meshtastic-mesh-cache'
import {
  MESHTASTIC_CHANNEL_INDEX_MAX,
  MESHTASTIC_CHANNEL_INDEX_MIN,
  normalizeMeshtasticChannelIndex,
} from '@/frontend/lib/meshtastic-channel-index'
import type {
  AttachmentBarPort,
  ComposerDraftPort,
  SendMeshMirrorDelayPort,
  SendTransportReadPort,
  VoiceRecordSendPanelPort,
} from '@/frontend/features/messenger-ports'
import type { ChatSendHandleOptions } from '@/frontend/features/send/chat-send-handle-options'
import {
  activeSendPathWriteDeniedReason,
  plaintextSendBlockedByCapabilitiesReason,
} from '@/frontend/lib/messenger-capability-gates'
const MESSAGE_PLACEHOLDER = 'Nachricht …'

function MeshVisibleNodesPicker(p: {
  nodes: readonly MeshtasticVisibleNode[]
  selectedNodeId: string
  onPick: (nodeId: string) => void
  onBroadcast: () => void
}) {
  const [q, setQ] = useState('')
  const filtered = useMemo(() => filterMeshtasticVisibleNodes(p.nodes, q), [p.nodes, q])
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-foreground">
        Direkt an sichtbaren Heltec / Node
      </label>
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Node suchen…"
        className="mb-2 w-full rounded-lg border border-border bg-input px-3 py-1.5 text-xs"
        aria-label="LoRa-Nodes suchen"
      />
      <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto overscroll-contain">
        {filtered.map((n) => (
          <button
            key={n.nodeId}
            type="button"
            onClick={() => p.onPick(n.nodeId)}
            className={cn(
              'rounded-md border px-2 py-1 text-[11px] hover:bg-accent',
              p.selectedNodeId.trim() === n.nodeId
                ? 'border-sky-500 bg-sky-500/15'
                : 'border-border bg-background'
            )}
          >
            {meshtasticVisibleNodeLabel(n)}
          </button>
        ))}
        <button
          type="button"
          onClick={p.onBroadcast}
          className="rounded-md border border-border px-2 py-1 text-[11px] text-muted-foreground hover:bg-accent"
        >
          An alle
        </button>
      </div>
      {filtered.length === 0 ? (
        <p className="mt-1 text-[11px] text-muted-foreground">Keine Treffer.</p>
      ) : null}
    </div>
  )
}

/** Nur echte Datei-Drags vom OS — sonst kein preventDefault auf dragOver (stört vertikales Scrollen auf dem Handy). */
function dataTransferLooksLikeFileDrag(dt: DataTransfer | null): boolean {
  if (!dt?.types?.length) return false
  try {
    return Array.from(dt.types).includes('Files')
  } catch {
    return false
  }
}

export type ChatViewSendPanelProps = AttachmentBarPort &
  ComposerDraftPort &
  SendTransportReadPort &
  SendMeshMirrorDelayPort &
  VoiceRecordSendPanelPort & {
  isPrivate: boolean
  sending: boolean
  loraOnlineFallbackOffer: { reasonLabel: string } | null
  onConfirmLoraOnline: () => void | Promise<void>
  onDismissLoraOnlineFallback: () => void
  apiStatus: ApiStatus | null
  /** Erster Live-Status-Poll abgeschlossen — verhindert „Wallet-Keys fehlen“ während Cold-Start. */
  statusPollAttempted?: boolean
  onSend: (opts?: ChatSendHandleOptions) => void | Promise<void>
  onCancelSend?: () => void
  status: 'idle' | 'success' | 'error'
  statusMsg: string
  onStatusFeedback?: (msg: string, status?: 'idle' | 'success' | 'error') => void
  partner?: string
  onPartnerChange?: (v: string) => void
  myAddress?: string
  composerDelivery?: ComposerDeliveryChannel
  messagingPersistenceMode?: MessagingPersistenceMode
  /** § H.3g 7a: Einträge in der lokalen Mailbox-Warteschlange (Opt-in). */
  offlineMailboxQueuePending?: number
  /** § H.6c: Einträge mit `timeIsTrusted === false` (Legacy ohne Feld zählt als unvertraut). */
  offlineMailboxQueueUntrustedTimeCount?: number
  /** § H.12 / SYNC §8.1: Einträge, die gerade im exponentiellen Backoff warten (kein sofortiger Retry). */
  offlineMailboxQueueBackoffCount?: number
  /** Kurztext der zuletzt gespeicherten Sendefehlermeldung (höchste `attempts`), nur lokal. */
  offlineMailboxQueueErrorHint?: string
  offlineMailboxQueueItems?: { id: string; recipient: string; createdAt: number; attempts: number; lastError?: string }[]
  onRemoveOfflineMailboxQueueItems?: (ids: string[]) => void
  /** Klartext-Funk: Ziel-Knoten (!hex) statt Broadcast. */
  meshPlaintextToNodeEnabled: boolean
  onMeshPlaintextToNodeEnabledChange: (v: boolean) => void
  meshPlaintextNodeId: string
  onMeshPlaintextNodeIdChange: (v: string) => void
  /** Live NodeDB (ohne Self) — Auswahl setzt Node-ID. */
  meshVisibleNodes?: readonly import('@/frontend/lib/meshtastic-visible-nodes').MeshtasticVisibleNode[]
  /** Kanäle vom Radio für Index-Wahl. */
  meshRadioChannels?: readonly import('@/frontend/lib/meshtastic-radio-channels').MeshtasticRadioChannel[]
  /** Expert: optionaler Meshtastic Channel-Index (0..7), leer = Default/Primary. */
  meshtasticChannelIndex?: number
  onMeshtasticChannelIndexChange?: (v: number | undefined) => void
  showMeshtasticChannelIndexInput?: boolean
  /** Manueller Status-/Drain-Impuls nach Netzwechsel, ohne kompletten Seitenreload. */
  onManualRefresh?: () => void | Promise<void>
  /** M4b: Kontaktverzeichnis für Mailbox-Routing-Hinweis */
  contactDirectory?: Record<string, ContactMeshEntryClient>
  /** Gruppenkanal: Team-Broadcast (1× Chain) statt pairwise */
  isGroupChannel?: boolean
  groupMailboxSendAll?: boolean
  groupMemberCount?: number
  groupTeamBroadcastReady?: boolean
  groupTeamMailboxObjectId?: string | null
  onOpenGroupSettings?: () => void
  /** Expert: Pfad-4-Checkbox; Simple Mode: nur Hinweistext. */
  showPath4Checkbox?: boolean
  /** Nur bei composerDelivery === 'telegram'. */
  onTelegramSend?: () => void | Promise<void>
  canSendTelegram?: boolean
  /** Telegram-Sendepfad + Bildanhang → echte sendPhoto nur mit Ack. */
  wantsTelegramPhoto?: boolean
  telegramUnencryptedMediaAck?: boolean
  onTelegramUnencryptedMediaAckChange?: (ack: boolean) => void
  telegramBusy?: boolean
  onNavigateHomeWhenLocked?: () => void
  composerMailboxObjectId?: string
  onComposerMailboxObjectIdChange?: (id: string) => void
  /** Verschlüsselt + online: Handshake-Status zur Empfänger-0x. */
  encryptedRecipientHandshakeStatus?: EncryptedRecipientHandshakeStatus
  /** 1:1 verschlüsselt online: 0x nur im Transport-Panel „Verschlüsselung & Partner“. */
  hideComposerIotaRecipient?: boolean
  /** Aktiver Sidebar-Chat: Name, Handshake-Badge, Verschlüsselt/Klartext. */
  activeConversationBar?: ChatViewActiveConversationBarProps
  /** Fallback-Umschalter im Composer, wenn keine activeConversationBar. */
  encryptionModeToggle?: Pick<
    ChatViewActiveConversationBarProps,
    'encrypted' | 'forcedTransport' | 'onEncryptedChange'
  >
  /** Immer gesetzt — Passphrase-Schutz muss ECDH-Verschlüsselung abschalten können. */
  onEncryptedChange?: (encrypted: boolean) => void
  /** Pinnwand-Kanal: Empfänger = feste Brett-0x (Server). */
  isPinnwandChannel?: boolean
  pinnwandBroadcastAddress?: string
  canPostToPinnwand?: boolean
  encryptedHandshakeBlocksSend?: boolean
  onEncryptedHandshakeForRecipient?: () => void | Promise<void>
  onEncryptedAcceptHandshakeForRecipient?: () => void | Promise<void>
  onOpenPhonebook?: () => void
  /** Aktiver Sendepfad — filtert Empfänger-Vorschläge. */
  activeSendPath?: import('@/frontend/lib/messenger-channel-send-path').ActiveSendPath
}

export function ChatViewSendPanel(p: ChatViewSendPanelProps) {
  const {
    isPrivate,
    meshLoRaImagesEnabled,
    onMeshLoRaImagesEnabledChange,
    meshSelfArchiveAfterLoRa,
    onMeshSelfArchiveAfterLoRaChange,
    encrypted,
    recipient,
    onRecipientChange,
    message,
    onMessageChange,
    sending,
    loraOnlineFallbackOffer,
    onConfirmLoraOnline,
    onDismissLoraOnlineFallback,
    apiStatus,
    statusPollAttempted = true,
    onSend,
    onCancelSend,
    status,
    statusMsg,
    onStatusFeedback,
    partner = '',
    onPartnerChange,
    myAddress = '',
    composerDelivery = 'chain',
    messagingPersistenceMode = 'event',
    offlineMailboxQueuePending = 0,
    offlineMailboxQueueUntrustedTimeCount = 0,
    offlineMailboxQueueBackoffCount = 0,
    offlineMailboxQueueErrorHint = '',
    offlineMailboxQueueItems = [],
    onRemoveOfflineMailboxQueueItems,
    meshPlaintextToNodeEnabled,
    onMeshPlaintextToNodeEnabledChange,
    meshPlaintextNodeId,
    onMeshPlaintextNodeIdChange,
    meshVisibleNodes = [],
    meshRadioChannels = [],
    meshtasticChannelIndex,
    onMeshtasticChannelIndexChange,
    showMeshtasticChannelIndexInput = false,
    onManualRefresh,
    contactDirectory = {},
    isGroupChannel = false,
    groupMailboxSendAll = false,
    groupMemberCount = 0,
    groupTeamBroadcastReady = false,
    groupTeamMailboxObjectId = null,
    onOpenGroupSettings,
    showPath4Checkbox = true,
    onTelegramSend,
    canSendTelegram = false,
    wantsTelegramPhoto = false,
    telegramUnencryptedMediaAck = false,
    onTelegramUnencryptedMediaAckChange,
    telegramBusy = false,
    onNavigateHomeWhenLocked,
    composerMailboxObjectId = '',
    onComposerMailboxObjectIdChange,
    encryptedRecipientHandshakeStatus = 'idle',
    encryptedHandshakeBlocksSend = false,
    hideComposerIotaRecipient = false,
    activeConversationBar,
    encryptionModeToggle,
    onEncryptedChange,
    isPinnwandChannel = false,
    pinnwandBroadcastAddress = '',
    canPostToPinnwand: canPostPinnwand = true,
    onEncryptedHandshakeForRecipient,
    onEncryptedAcceptHandshakeForRecipient,
    onOpenPhonebook,
    voicePhase,
    voiceActiveKind,
    voiceProgress01,
    voiceMaxSeconds,
    voiceEmergencyMaxSeconds,
    sosVoiceFollowsOnline,
    forcedTransport,
    onVoiceToggle,
    voiceNormalBlockedStart,
    voiceBusy,
    voiceRecording,
    ...attachmentBarProps
  } = p

  const [dropHover, setDropHover] = useState(false)
  const [showLoraChunkDetails, setShowLoraChunkDetails] = useState(false)
  const [showQueueItems, setShowQueueItems] = useState(false)
  const [selectedQueueIds, setSelectedQueueIds] = useState<string[]>([])
  const [cameraPick, setCameraPick] = useState<(() => void) | null>(null)
  const dragDepth = useRef(0)
  const registerCameraPick = useCallback((pick: () => void) => setCameraPick(() => pick), [])

  const voiceLocksComposer = voiceRecording || voiceBusy
  const dropDisabled = attachmentBarProps.compactBusy || sending || voiceLocksComposer

  const onComposerDragEnter = (e: DragEvent) => {
    if (dropDisabled) return
    if (!dataTransferLooksLikeFileDrag(e.dataTransfer)) return
    e.preventDefault()
    e.stopPropagation()
    dragDepth.current += 1
    setDropHover(true)
  }

  const onComposerDragLeave = (e: DragEvent) => {
    // Kein Files-Check: types kann beim Leave leer sein — Tiefe nur zurücksetzen, wenn wir ein File-Drag betreten hatten.
    if (dragDepth.current === 0) return
    e.preventDefault()
    e.stopPropagation()
    dragDepth.current = Math.max(0, dragDepth.current - 1)
    if (dragDepth.current === 0) setDropHover(false)
  }

  const onComposerDragOver = (e: DragEvent) => {
    if (dropDisabled) return
    if (!dataTransferLooksLikeFileDrag(e.dataTransfer)) return
    e.preventDefault()
    e.stopPropagation()
  }

  const onComposerDrop = (e: DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    dragDepth.current = 0
    setDropHover(false)
    if (dropDisabled) return
    const file = e.dataTransfer.files?.[0]
    if (!file) return
    void attachmentBarProps.ingestChatAttachmentFile(file)
  }

  const hasNoPayload =
    !message.trim() &&
    !attachmentBarProps.attachedBlobBase64 &&
    attachmentBarProps.attachedLora == null &&
    attachmentBarProps.attachedTxtFile == null &&
    attachmentBarProps.attachedAudioBase64 == null

  /** value='' damit dieselbe Datei erneut gewählt werden kann (change-Event). */
  const openCompactFilePicker = () => {
    const el = attachmentBarProps.compactFileRef.current
    if (!el) return
    el.value = ''
    el.click()
  }

  const meshFunkSpecialMode = meshLoRaImagesEnabled || meshSelfArchiveAfterLoRa

  const meshPlaintextBlocked =
    !encrypted &&
    forcedTransport === 'mesh' &&
    !(
      isPrivate &&
      meshLoRaImagesEnabled &&
      attachmentBarProps.attachedLora != null &&
      !attachmentBarProps.attachedBlobBase64 &&
      attachmentBarProps.attachedTxtFile == null
    ) &&
    ([...message].length > MESH_PLAINTEXT_MAX_CHARS ||
      !!attachmentBarProps.attachedBlobBase64 ||
      !!attachmentBarProps.attachedAudioBase64 ||
      attachmentBarProps.attachedTxtFile != null)

  /**
   * Funk-Sondermodus: nur Kurztext + LoRa-Bild, keine IOTA-Blobs/Audio/.txt.
   * Nur bei Sendepfad Funk — sonst blockieren sticky LS-Flags (Bilder/Verankern) fälschlich IOTA.
   */
  const meshPath4Blocked =
    forcedTransport === 'mesh' &&
    meshFunkSpecialMode &&
    (!isPrivate ||
      !!attachmentBarProps.attachedBlobBase64 ||
      !!attachmentBarProps.attachedAudioBase64 ||
      attachmentBarProps.attachedTxtFile != null)

  const klartextIota = useMemo(
    () => resolveComposerKlartextIotaAddress(recipient, partner ?? '', isPrivate),
    [recipient, partner, isPrivate]
  )

  const groupMailboxInternetChain =
    isGroupChannel && messagingPersistenceMode === 'mailbox' && forcedTransport === 'internet'
  /** Klartext: Gruppe + Mailbox + Internet braucht Team-Postfach; Funk-Gruppe braucht Mitglieder. */
  const groupSendReady =
    isGroupChannel &&
    (groupMailboxInternetChain
      ? groupTeamBroadcastReady
      : groupMemberCount > 0 || forcedTransport === 'mesh')
  const groupEncNeedsTeamKey =
    Boolean(encrypted && groupMailboxInternetChain && groupTeamMailboxObjectId) &&
    !hasTeamBroadcastKey(groupTeamMailboxObjectId || '')
  const meshKlartextRecipientOk =
    encrypted ||
    klartextIota.length > 0 ||
    groupSendReady ||
    (forcedTransport === 'mesh' &&
      (!meshPlaintextToNodeEnabled || parseMeshtasticNodeIdToNumber(meshPlaintextNodeId) !== null))
  const encryptedRecipientOk =
    !encrypted ||
    /^0x[a-f0-9]{64}$/i.test(
      resolveComposerIotaAddress(recipient, partner ?? '', true).trim()
    ) ||
    groupSendReady
  const recipientMissingHint = describeMissingComposerIotaRecipient({
    recipient,
    partner: partner ?? '',
    encrypted,
    isPrivate,
  })

  const [privacySoftLocked, setPrivacySoftLockedState] = useState(() => isPrivacySoftLocked())
  useEffect(() => {
    const sync = () => setPrivacySoftLockedState(isPrivacySoftLocked())
    sync()
    window.addEventListener(PRIVACY_SOFT_LOCK_CHANGED_EVENT, sync)
    return () => window.removeEventListener(PRIVACY_SOFT_LOCK_CHANGED_EVENT, sync)
  }, [])
  const vaultLocked = isStandaloneMessengerWithoutBasis()
    ? !getDirectIotaSessionSigner() || privacySoftLocked
    : apiStatus?.locked === true || privacySoftLocked
  const sessionKeysReady = isMessengerSessionKeysReady(apiStatus)
  const sessionKeysMissingBlock = shouldBlockSendForMissingSessionKeys(apiStatus, statusPollAttempted)
  const isTelegramDelivery = composerDelivery === 'telegram'
  const onlineChainNeedsKeys = !isTelegramDelivery && forcedTransport === 'internet'

  const sendPathCapabilityBlocked = Boolean(
    activeSendPathWriteDeniedReason(apiStatus, forcedTransport, composerDelivery ?? 'chain')
  )
  const plaintextCapabilityBlocked = Boolean(
    plaintextSendBlockedByCapabilitiesReason(apiStatus, encrypted, forcedTransport)
  )

  const sendDisabled =
    sending ||
    vaultLocked ||
    (isPinnwandChannel && !canPostPinnwand) ||
    (onlineChainNeedsKeys && sessionKeysMissingBlock) ||
    loraOnlineFallbackOffer != null ||
    hasNoPayload ||
    (groupMailboxInternetChain && !groupTeamBroadcastReady) ||
    groupEncNeedsTeamKey ||
    (!encrypted && !meshKlartextRecipientOk) ||
    !encryptedRecipientOk ||
    meshPlaintextBlocked ||
    meshPath4Blocked ||
    sendPathCapabilityBlocked ||
    plaintextCapabilityBlocked

  const sendDisableReason = useMemo(() => {
    if (sending) return 'Senden läuft bereits…'
    if (vaultLocked) {
      return privacySoftLocked && apiStatus?.locked !== true
        ? 'Tresor-Pause — Passwort für „Weitersprechen“ (Sitzung war im RAM).'
        : 'Tresor gesperrt — bitte zuerst entsperren.'
    }
    if (onlineChainNeedsKeys && sessionKeysMissingBlock) {
      return 'Wallet-Keys fehlen — unten „Tresor entsperren“ oder Badge „Tresor: Keys fehlen“ im Header.'
    }
    if (loraOnlineFallbackOffer != null) return 'LoRa-Online-Fallback offen — zuerst bestätigen oder abbrechen.'
    if (hasNoPayload) return 'Text oder Anhang eingeben.'
    if (isPinnwandChannel && !canPostPinnwand) {
      return 'Nur autorisierte Führungs-Adressen dürfen auf die Pinnwand schreiben.'
    }
    if (isGroupChannel && groupMailboxInternetChain && !groupTeamBroadcastReady) {
      return 'Gruppe: links „Gruppen → Verwalten“ — Team-Postfach verknüpfen (1× Broadcast).'
    }
    if (groupEncNeedsTeamKey) {
      return GROUP_ENCRYPTED_TEAM_BROADCAST_PENDING_MSG
    }
    if ((!encrypted && !meshKlartextRecipientOk) || !encryptedRecipientOk) {
      return isGroupChannel && groupMemberCount === 0
        ? 'Gruppe: unter Verwalten Mitglieder eintragen und speichern — dann geht Senden ohne Empfängerfeld.'
        : recipientMissingHint ||
            'Empfänger fehlt: volle Wallet-0x (64 Hex) im Empfänger- oder Partner-Feld. Telefonbuch nicht nötig.'
    }
    if (meshPlaintextBlocked) return 'Nachricht zu lang oder Anhang für Funk-Klartext nicht erlaubt.'
    if (meshPath4Blocked) return 'Funk-Optionen passen nicht zur aktuellen Anhang-Auswahl.'
    const capReason = activeSendPathWriteDeniedReason(apiStatus, forcedTransport, composerDelivery ?? 'chain')
    if (capReason) return capReason
    const plainCapReason = plaintextSendBlockedByCapabilitiesReason(apiStatus, encrypted, forcedTransport)
    if (plainCapReason) return plainCapReason
    return undefined
  }, [
    sending,
    vaultLocked,
    privacySoftLocked,
    onlineChainNeedsKeys,
    sessionKeysMissingBlock,
    loraOnlineFallbackOffer,
    hasNoPayload,
    encrypted,
    meshKlartextRecipientOk,
    encryptedRecipientOk,
    recipientMissingHint,
    meshPlaintextBlocked,
    meshPath4Blocked,
    apiStatus,
    forcedTransport,
    composerDelivery,
    groupMailboxInternetChain,
    groupTeamBroadcastReady,
    groupEncNeedsTeamKey,
    isGroupChannel,
    groupMemberCount,
    isPinnwandChannel,
    canPostPinnwand,
  ])

  const onlineConnected = !!apiStatus?.connected
  const showTelegramField = needsComposerTelegramId({
    deliveryChannel: composerDelivery,
    isPrivate,
  })
  const [manualAddressMode, setManualAddressMode] = useState(false)
  const [privacyToolsOpen, setPrivacyToolsOpen] = useState(
    () =>
      readPassphraseProtectEnabled() ||
      readPassphraseZeitkapselModeEnabled() ||
      readDiskretSendEnabled()
  )
  useEffect(() => {
    setManualAddressMode(false)
  }, [partner, activeConversationBar?.displayName, activeConversationBar?.addressLine])

  useEffect(() => {
    const syncPrivacy = () => {
      if (
        readPassphraseProtectEnabled() ||
        readPassphraseZeitkapselModeEnabled() ||
        readDiskretSendEnabled()
      ) {
        setPrivacyToolsOpen(true)
      }
    }
    window.addEventListener(PASSPHRASE_MESSAGE_VAULT_CHANGED_EVENT, syncPrivacy)
    window.addEventListener(DISKRET_SEND_CHANGED_EVENT, syncPrivacy)
    return () => {
      window.removeEventListener(PASSPHRASE_MESSAGE_VAULT_CHANGED_EVENT, syncPrivacy)
      window.removeEventListener(DISKRET_SEND_CHANGED_EVENT, syncPrivacy)
    }
  }, [])

  /** „Nochmals senden“ in der Abbruch-Nachricht (Posteingang). */
  useEffect(() => {
    const onRetry = () => {
      if (sending) {
        toast.message('Senden läuft noch — Abbruch oder warten, dann erneut „Nochmals senden“.')
        return
      }
      if (attachmentBarProps.attachedLora == null) {
        toast.error('Kein LoRa-Bild mehr im Composer — bitte erneut „Bilder über Funk“ und Bild wählen.')
        return
      }
      if (!meshLoRaImagesEnabled) {
        onMeshLoRaImagesEnabledChange(true)
      }
      /** forceMeshLoRaImages: Toggle-setState ist asynchron — sonst Fallthrough ohne Bild-Pfad. */
      void onSend({ forceMeshLoRaImages: true })
    }
    window.addEventListener(MORG_LORA_RETRY_EVENT, onRetry)
    return () => window.removeEventListener(MORG_LORA_RETRY_EVENT, onRetry)
  }, [
    attachmentBarProps.attachedLora,
    meshLoRaImagesEnabled,
    onMeshLoRaImagesEnabledChange,
    onSend,
    sending,
  ])

  const showIotaField =
    (!hideComposerIotaRecipient || manualAddressMode) &&
    !(isGroupChannel && groupMailboxSendAll) &&
    needsComposerIotaAddress({
      deliveryChannel: composerDelivery,
      encrypted,
      forcedTransport,
      meshPlaintextToNodeEnabled,
    })

  const showVoiceMemoControls =
    isPrivate && forcedTransport === 'internet' && !isTelegramDelivery
  const voiceMemoActive =
    showVoiceMemoControls &&
    (voiceRecording || voiceBusy || (voiceActiveKind === 'normal' && voicePhase !== 'idle'))
  const showMailboxUi =
    !isPinnwandChannel &&
    needsComposerMailboxUi({
      deliveryChannel: composerDelivery,
      forcedTransport,
      recipient,
      partner: partner ?? '',
      encrypted,
    })
  const showRecipientRow =
    showTelegramField ||
    showIotaField ||
    (showMailboxUi && !groupMailboxSendAll) ||
    (!isPrivate &&
      (showComposerRecipientRow({
        isPrivate,
        deliveryChannel: composerDelivery,
        encrypted,
        forcedTransport,
        meshPlaintextToNodeEnabled,
      }) ||
        !encrypted))

  const composerIota = useMemo(
    () => resolveComposerIotaAddress(recipient, partner ?? '', encrypted),
    [recipient, partner, encrypted]
  )
  const composerIotaTargets = useMemo(
    () => parseComposerIotaRecipientAddresses(recipient, partner ?? '', encrypted),
    [recipient, partner, encrypted]
  )
  const composerIotaBroadcast = composerIotaTargets.length > 1

  const composerIotaField = useMemo(
    () => resolveComposerIotaFieldValue(recipient, partner ?? '', encrypted),
    [recipient, partner, encrypted]
  )

  const composerTelegramIds = useMemo(
    () =>
      resolveComposerTelegramChatIds(recipient, contactDirectory, composerIota, {
        telegramDelivery: isTelegramDelivery,
      }),
    [recipient, contactDirectory, composerIota, isTelegramDelivery]
  )

  const telegramInputFocused = useRef(false)
  const [telegramDraft, setTelegramDraft] = useState('')

  useEffect(() => {
    if (!showTelegramField) return
    if (telegramInputFocused.current) return
    setTelegramDraft(telegramRecipientToComposerDisplay(recipient))
  }, [showTelegramField, recipient])

  const meshBroadcastNoRecipient =
    !isTelegramDelivery &&
    !encrypted &&
    forcedTransport === 'mesh' &&
    !meshPlaintextToNodeEnabled

  const chainRecipientReady =
    encrypted
      ? /^0x[a-f0-9]{64}$/i.test((composerIota || recipient.trim()).toLowerCase())
      : meshBroadcastNoRecipient || meshKlartextRecipientOk

  const primarySendDisabled = isTelegramDelivery
    ? !canSendTelegram || telegramBusy || sending || vaultLocked
    : sendDisabled

  const encryptedOnlineSendBlocked =
    encrypted && forcedTransport === 'internet' && !isTelegramDelivery && encryptedHandshakeBlocksSend

  const primarySendReady =
    sessionKeysReady &&
    !vaultLocked &&
    !sending &&
    !telegramBusy &&
    !encryptedOnlineSendBlocked &&
    (isTelegramDelivery
      ? canSendTelegram
      : !hasNoPayload &&
        chainRecipientReady &&
        !meshPlaintextBlocked &&
        !meshPath4Blocked &&
        loraOnlineFallbackOffer == null)

  const showPrimarySendButton =
    isTelegramDelivery || forcedTransport === 'internet' || forcedTransport === 'mesh'

  const handlePrimarySend = () => {
    if (isTelegramDelivery) {
      void onTelegramSend?.()
      return
    }
    void onSend()
  }

  const recipientSuggestions = useMemo(() => {
    const path: ActiveSendPath = p.activeSendPath ?? 'internet'
    const set = new Set<string>()
    const connected = Array.isArray(apiStatus?.connectedAddresses) ? apiStatus.connectedAddresses : []
    for (const a of connected) {
      const t = String(a || '').trim()
      if (/^0x[a-fA-F0-9]{64}$/.test(t)) set.add(t)
    }
    const own = String(apiStatus?.myAddress || '').trim()
    if (/^0x[a-fA-F0-9]{64}$/.test(own)) set.add(own)
    if (contactDirectory) {
      for (const [key, entry] of Object.entries(contactDirectory)) {
        const k = key.trim().toLowerCase()
        if (!contactReachableOnSendPath(k, entry, path)) continue
        if (path === 'telegram') {
          const tid = entry.telegramChatId?.trim()
          if (tid && /^-?\d{1,20}$/.test(tid)) {
            set.add(tid)
          } else if (/^tg:-?\d{1,20}$/.test(k)) {
            set.add(k.slice(3))
          }
        } else if (/^0x[a-f0-9]{64}$/.test(k)) {
          set.add(k)
        }
      }
    }
    return Array.from(set)
  }, [apiStatus?.connectedAddresses, apiStatus?.myAddress, contactDirectory, p.activeSendPath])

  const telegramContactSuggestions = useMemo(() => {
    const set = new Set<string>()
    if (contactDirectory) {
      for (const [key, entry] of Object.entries(contactDirectory)) {
        if (!contactReachableOnSendPath(key, entry, 'telegram')) continue
        const tid = entry.telegramChatId?.trim()
        if (tid && /^-?\d{1,20}$/.test(tid)) set.add(tid)
      }
    }
    return Array.from(set)
  }, [contactDirectory])

  const messageRef = useRef<HTMLTextAreaElement>(null)

  const insertEmojiIntoMessage = (emoji: string) => {
    const el = messageRef.current
    if (!el) {
      onMessageChange(message + emoji)
      return
    }
    const start = el.selectionStart ?? message.length
    const end = el.selectionEnd ?? message.length
    const next = message.slice(0, start) + emoji + message.slice(end)
    onMessageChange(next)
    requestAnimationFrame(() => {
      el.focus()
      const pos = start + emoji.length
      el.setSelectionRange(pos, pos)
    })
  }

  /** Lokal-Whisper (H.18) — Browser-Cloud-STT fällt hier oft mit „network“ aus. */
  const localSttRef = useRef<LocalSttRecordingHandle | null>(null)
  const localSttMaxTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const localSttBusyRef = useRef(false)
  const [sttListening, setSttListening] = useState(false)

  useEffect(() => {
    return () => {
      if (localSttMaxTimerRef.current) clearTimeout(localSttMaxTimerRef.current)
      localSttRef.current?.abort()
      localSttRef.current = null
    }
  }, [])

  const prepareSttDictation = () => {
    const composer = document.getElementById('chat-composer-message') as HTMLTextAreaElement | null
    composer?.focus()

    const append = (piece: string) => {
      const t = piece.trim()
      if (!t) return
      const el = document.getElementById('chat-composer-message') as HTMLTextAreaElement | null
      const cur = (el?.value ?? message).trimEnd()
      onMessageChange(cur ? `${cur} ${t}` : t)
    }

    const guideOsDictation = (why?: string) => {
      composer?.focus()
      toast.message(why ? `${why} ${osDictationHint()}` : osDictationHint(), { duration: 8_000 })
    }

    const finishLocalRecording = async () => {
      const rec = localSttRef.current
      localSttRef.current = null
      if (localSttMaxTimerRef.current) {
        clearTimeout(localSttMaxTimerRef.current)
        localSttMaxTimerRef.current = null
      }
      setSttListening(false)
      if (!rec || localSttBusyRef.current) return
      localSttBusyRef.current = true
      const toastId = toast.loading('Transkribiere (Deutsch)…')
      try {
        const { samples, sampleRate } = await rec.stop()
        if (!samples.length) {
          toast.error('Keine Aufnahme — erneut versuchen oder Win+H.', { id: toastId })
          return
        }
        const text = await transcribeGermanPcm(samples, sampleRate, (msg) => {
          toast.loading(msg, { id: toastId })
        })
        if (!text) {
          toast.message('Kein Text erkannt — klarer sprechen oder Win+H.', { id: toastId })
          return
        }
        append(text)
        toast.success('Text eingefügt.', { id: toastId })
        composer?.focus()
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Lokal-STT fehlgeschlagen.'
        toast.error(msg, { id: toastId })
        guideOsDictation('Lokal-Diktat nicht möglich.')
      } finally {
        localSttBusyRef.current = false
      }
    }

    if (localSttRef.current) {
      void finishLocalRecording()
      return
    }

    if (localSttBusyRef.current) {
      toast.message('Transkription läuft noch…')
      return
    }

    if (!canUseLocalWhisperStt()) {
      guideOsDictation('Lokal-Diktat nicht verfügbar.')
      return
    }

    void (async () => {
      try {
        const handle = await startLocalSttRecording()
        localSttRef.current = handle
        setSttListening(true)
        toast.message('Lokal-Diktat: sprechen — Plus → „Diktat stoppen“.', { duration: 5_000 })
        localSttMaxTimerRef.current = setTimeout(() => {
          if (localSttRef.current) void finishLocalRecording()
        }, LOCAL_STT_MAX_MS)
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Mikrofon nicht verfügbar.'
        if (/permission|notallowed|denied|mikrofon/i.test(msg)) {
          toast.error('Mikrofon-Zugriff verweigert.')
          return
        }
        toast.error(msg)
        guideOsDictation()
      }
    })()
  }


  const loraRetryDetails = useMemo(() => {
    const reason = (loraOnlineFallbackOffer?.reasonLabel || '').toLowerCase()
    const luma = reason.includes('luma') && !reason.includes('chroma') ? 'fehlgeschlagen' : 'ok/gesendet'
    const chroma = reason.includes('chroma') ? 'fehlgeschlagen' : reason.includes('luma') ? 'ausstehend' : 'unklar'
    return { luma, chroma }
  }, [loraOnlineFallbackOffer?.reasonLabel])

  return (
    <div className="rounded-xl border border-border bg-card p-3 sm:p-4">
      <div className="space-y-3">
        {activeConversationBar ? <ChatViewActiveConversationBar {...activeConversationBar} /> : null}
        {encryptionModeToggle ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-muted-foreground">Verschlüsselung</p>
            <ChatViewEncryptionModeToggle {...encryptionModeToggle} />
          </div>
        ) : null}
        {forcedTransport === 'internet' && privacyToolsOpen ? (
          <div className="space-y-2 rounded-xl border border-border/70 bg-muted/15 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-foreground">Nachrichtenschutz</p>
              <button
                type="button"
                className="text-[11px] text-muted-foreground underline hover:no-underline"
                onClick={() => setPrivacyToolsOpen(false)}
              >
                Zuklappen
              </button>
            </div>
            <ChatViewDiskretToggle
              encrypted={encrypted}
              onEncryptedChange={onEncryptedChange ?? encryptionModeToggle?.onEncryptedChange}
            />
            <PassphraseProtectComposerToggle
              encrypted={encrypted}
              onEncryptedChange={onEncryptedChange ?? encryptionModeToggle?.onEncryptedChange}
              onRequestVaultSession={onNavigateHomeWhenLocked}
            />
          </div>
        ) : null}
        {showRecipientRow ? (
          <div className="min-h-[4.5rem]">
            {showTelegramField ? (
              <>
                <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                  Empfänger · Telegram-Sendepfad (Chat-ID, mehrere mit Komma)
                </label>
                <p className="mb-1.5 text-[11px] leading-snug text-muted-foreground">
                  Hier geht die Nachricht <strong className="font-medium text-foreground">direkt über den Bot</strong>{' '}
                  (ohne IOTA). Der optionale Klingel-Hinweis nach IOTA-Send steht unter Einstellungen → Telegram.
                </p>
                {wantsTelegramPhoto ? (
                  <label className="mb-2 flex items-start gap-2 rounded-lg border border-amber-600/40 bg-amber-950/20 px-3 py-2 text-[11px] leading-snug text-amber-100/95">
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={telegramUnencryptedMediaAck}
                      onChange={(e) => onTelegramUnencryptedMediaAckChange?.(e.target.checked)}
                    />
                    <span>
                      Bild wirklich über Telegram senden — <strong>unverschlüsselt</strong> auf
                      Telegram-Servern (kein E2EE). Ohne Haken nur Platzhalter-Text.
                    </span>
                  </label>
                ) : null}
                <input
                  type="text"
                  list="chat-telegram-recipients"
                  value={telegramDraft}
                  onFocus={() => {
                    telegramInputFocused.current = true
                  }}
                  onBlur={() => {
                    telegramInputFocused.current = false
                    onRecipientChange(telegramDraft.trim())
                  }}
                  onChange={(e) => {
                    const raw = e.target.value
                    setTelegramDraft(raw)
                    onRecipientChange(raw)
                  }}
                  placeholder="1156058618, 987654321 — aus Telefonbuch oder @userinfobot"
                  className="w-full rounded-lg border border-border bg-input px-4 py-2.5 font-mono text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
                <datalist id="chat-telegram-recipients">
                  {telegramContactSuggestions.map((id) => (
                    <option key={id} value={id} />
                  ))}
                </datalist>
                {composerTelegramIds.length > 1 ? (
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    {composerTelegramIds.length} Empfänger — Senden geht an alle.
                  </p>
                ) : null}
              </>
            ) : isPinnwandChannel && pinnwandBroadcastAddress ? null : showIotaField ? (
              <>
                <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                  Empfänger · Wallet (0x{composerIotaBroadcast ? ', mehrere mit Komma' : ''})
                </label>
                <input
                  id="chat-composer-iota-recipient"
                  type="text"
                  list="chat-recipient-addresses"
                  value={composerIotaField}
                  onChange={(e) => {
                    const v = sanitizeComposerAddressInput(e.target.value)
                    onPartnerChange?.(v)
                    onRecipientChange(v)
                  }}
                  placeholder={
                    composerIotaBroadcast
                      ? '0x + 64 Hex, mehrere mit Komma'
                      : 'volle 0x + 64 Hex (nicht Kurzform 0x…abcd)'
                  }
                  className="w-full rounded-lg border border-border bg-input px-4 py-2.5 font-mono text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
                <datalist id="chat-recipient-addresses">
                  {recipientSuggestions.map((addr) => (
                    <option key={addr} value={addr} />
                  ))}
                </datalist>
                {recipientMissingHint && (recipient.trim() || (partner ?? '').trim()) ? (
                  <p className="mt-1 text-[10px] text-amber-800 dark:text-amber-200">{recipientMissingHint}</p>
                ) : null}
                {composerIotaBroadcast ? (
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    {composerIotaTargets.length} Empfänger — Verschlüsselt/Klartext oben wählen; Senden erzeugt pro
                    Empfänger eine Transaktion (PTB, sonst Event).
                  </p>
                ) : null}
                {encrypted && forcedTransport === 'internet' && !composerIotaBroadcast ? (
                  <ChatViewEncryptedRecipientHandshakeBar
                    status={encryptedRecipientHandshakeStatus}
                    sending={sending}
                    myAddress={myAddress}
                    onHandshake={onEncryptedHandshakeForRecipient}
                    onAccept={onEncryptedAcceptHandshakeForRecipient}
                    onPeeringImported={({ address }) => {
                      const v = address.trim().toLowerCase()
                      onPartnerChange?.(v)
                      onRecipientChange(v)
                    }}
                    onPeeringStatus={(m) => onStatusFeedback?.(m)}
                  />
                ) : null}
              </>
            ) : null}
            {!showTelegramField && showMailboxUi && !groupMailboxSendAll ? (
              <div className="mt-2">
                <ChatViewContactSendMailboxSelect
                  recipientWallet={composerIota}
                  myAddress={myAddress}
                  contactDirectory={contactDirectory ?? {}}
                  serverMailboxId={(() => {
                    const fromApi = (apiStatus?.mailboxId ?? '').trim()
                    if (/^0x[a-fA-F0-9]{64}$/i.test(fromApi)) {
                      cacheServerMailboxObjectId(fromApi)
                      return fromApi
                    }
                    const fromSnap = (getDirectMailboxChainSnapshot()?.mailboxId ?? '').trim()
                    if (/^0x[a-fA-F0-9]{64}$/i.test(fromSnap)) {
                      cacheServerMailboxObjectId(fromSnap)
                      return fromSnap
                    }
                    return readCachedServerMailboxObjectId() || undefined
                  })()}
                  onTargetChange={(_target, resolvedObjectId) =>
                    onComposerMailboxObjectIdChange?.(resolvedObjectId)
                  }
                />
              </div>
            ) : null}
          </div>
        ) : null}

        {!isTelegramDelivery && !encrypted && forcedTransport === 'mesh' && (
          <div className="rounded-lg border border-sky-500/30 bg-sky-500/5 p-3 space-y-2">
            {meshVisibleNodes.length > 0 ? (
              <MeshVisibleNodesPicker
                nodes={meshVisibleNodes}
                selectedNodeId={meshPlaintextToNodeEnabled ? meshPlaintextNodeId : ''}
                onPick={(nodeId) => {
                  onMeshPlaintextToNodeEnabledChange(true)
                  onMeshPlaintextNodeIdChange(nodeId)
                }}
                onBroadcast={() => {
                  onMeshPlaintextToNodeEnabledChange(false)
                  onMeshPlaintextNodeIdChange('')
                }}
              />
            ) : null}
            <label className="flex cursor-pointer items-start gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={meshPlaintextToNodeEnabled}
                onChange={(e) => onMeshPlaintextToNodeEnabledChange(e.target.checked)}
                className="mt-1 border-border"
              />
              <span>An Node-ID senden (statt „An alle“)</span>
            </label>
            {meshPlaintextToNodeEnabled ? (
              <div className="space-y-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">Node-ID</label>
                  <input
                    type="text"
                    value={meshPlaintextNodeId}
                    onChange={(e) => onMeshPlaintextNodeIdChange(e.target.value.trim())}
                    placeholder="!1a2b3c4d"
                    className="w-full rounded-lg border border-border bg-input px-3 py-2 font-mono text-xs"
                    spellCheck={false}
                  />
                  {meshPlaintextNodeId.trim() && parseMeshtasticNodeIdToNumber(meshPlaintextNodeId) === null ? (
                    <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                      Format: Ausrufezeichen + 1–8 Hex-Ziffern.
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}
            {(showMeshtasticChannelIndexInput || meshRadioChannels.length > 0) && onMeshtasticChannelIndexChange ? (
              <div>
                <label htmlFor="chat-mesh-channel-index" className="mb-1 block text-xs font-medium text-foreground">
                  Funk-Kanal (vom Radio)
                </label>
                {meshRadioChannels.length > 0 ? (
                  <select
                    id="chat-mesh-channel-index"
                    className="w-full rounded-lg border border-border bg-input px-3 py-2 text-xs"
                    value={meshtasticChannelIndex ?? ''}
                    onChange={(e) => {
                      const v = e.target.value
                      onMeshtasticChannelIndexChange(
                        v === '' ? undefined : normalizeMeshtasticChannelIndex(v)
                      )
                    }}
                  >
                    <option value="">Primary / Default (Index 0)</option>
                    {meshRadioChannels
                      .filter((c) => c.role !== 'disabled')
                      .map((c) => (
                        <option key={c.index} value={c.index}>
                          {meshtasticRadioChannelLabel(c)}
                        </option>
                      ))}
                  </select>
                ) : (
                  <input
                    id="chat-mesh-channel-index"
                    type="number"
                    min={MESHTASTIC_CHANNEL_INDEX_MIN}
                    max={MESHTASTIC_CHANNEL_INDEX_MAX}
                    step={1}
                    value={meshtasticChannelIndex ?? ''}
                    onChange={(e) => {
                      onMeshtasticChannelIndexChange(normalizeMeshtasticChannelIndex(e.target.value))
                    }}
                    placeholder="leer = Primary"
                    className="w-full rounded-lg border border-border bg-input px-3 py-2 font-mono text-xs"
                    inputMode="numeric"
                  />
                )}
              </div>
            ) : null}
          </div>
        )}

        <ChatViewAttachmentBar
          {...attachmentBarProps}
          sending={sending}
          pickDisabled={voiceLocksComposer}
          showImportPickers={false}
          onRegisterCameraPick={registerCameraPick}
        />

        <div
          onDragEnter={onComposerDragEnter}
          onDragLeave={onComposerDragLeave}
          onDragOver={onComposerDragOver}
          onDrop={onComposerDrop}
          className={cn(
            'touch-pan-y rounded-xl border border-border/60 bg-muted/20 p-2 transition-colors',
            dropHover && !dropDisabled && 'border-primary/50 bg-primary/5 ring-2 ring-primary/25'
          )}
        >
          <ChatViewEncryptionContextHint
            className="mb-2"
            forcedTransport={forcedTransport}
            encrypted={encrypted}
            isGroupChannel={isGroupChannel}
            groupTeamBroadcastReady={groupTeamBroadcastReady}
          />
          {!encrypted && forcedTransport === 'mesh' ? (
            <div className="mb-2 rounded-md border border-orange-600/45 bg-orange-950/35 px-3 py-2 text-xs tabular-nums text-orange-50">
              <span className="font-semibold">Klartext-Funk</span> · {[...message].length}/{MESH_PLAINTEXT_MAX_CHARS}{' '}
              Zeichen
              {attachmentBarProps.attachedBlobBase64 ||
              attachmentBarProps.attachedAudioBase64 ||
              attachmentBarProps.attachedTxtFile != null ||
              attachmentBarProps.attachedLora != null
                ? ' · keine Anhänge'
                : null}
            </div>
          ) : null}

          <div className="flex items-end gap-2">
            {isPrivate ? (
              <ChatViewComposerPlusMenu
                disabled={dropDisabled}
                onPickFile={openCompactFilePicker}
                onPickCamera={() => cameraPick?.()}
                showStt={
                  forcedTransport === 'internet' || forcedTransport === 'mesh' || isTelegramDelivery
                }
                onStt={prepareSttDictation}
                sttLabel={sttListening ? 'Diktat stoppen' : 'Lokal-Diktat (STT)'}
                extraItems={(closePlus) => (
                  <>
                    <div className="px-1 py-1">
                      <ChatComposerEmojiPicker
                        onPick={insertEmojiIntoMessage}
                        disabled={sending || voiceLocksComposer}
                        compact
                      />
                    </div>
                    {onOpenPhonebook ? (
                      <button
                        type="button"
                        disabled={sending || voiceLocksComposer}
                        onClick={onOpenPhonebook}
                        className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted/70 text-muted-foreground">
                          <BookUser className="h-4 w-4" aria-hidden />
                        </span>
                        Telefonbuch
                      </button>
                    ) : null}
                    {hideComposerIotaRecipient && !manualAddressMode && !showTelegramField ? (
                      <button
                        type="button"
                        disabled={sending || voiceLocksComposer}
                        onClick={() => setManualAddressMode(true)}
                        className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted/70 text-muted-foreground">
                          <Send className="h-4 w-4" aria-hidden />
                        </span>
                        An Adresse senden…
                      </button>
                    ) : null}
                    {showVoiceMemoControls && !voiceMemoActive ? (
                      <button
                        type="button"
                        disabled={sending || voiceNormalBlockedStart}
                        onClick={onVoiceToggle}
                        className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted/70 text-muted-foreground">
                          <Mic className="h-4 w-4" aria-hidden />
                        </span>
                        Sprachnachricht
                      </button>
                    ) : null}
                    {forcedTransport === 'internet' && !isTelegramDelivery ? (
                      <>
                        <button
                          type="button"
                          disabled={sending || voiceLocksComposer}
                          onClick={() => {
                            writePassphraseProtectEnabled(false)
                            writePassphraseZeitkapselModeEnabled(false)
                            writeDiskretSendEnabled(true)
                            if (!encrypted) onEncryptedChange?.(true)
                            setPrivacyToolsOpen(true)
                            closePlus()
                          }}
                          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted/70 text-muted-foreground">
                            <EyeOff className="h-4 w-4" aria-hidden />
                          </span>
                          Tarnmodus…
                        </button>
                        <button
                          type="button"
                          disabled={sending || voiceLocksComposer || encrypted}
                          title={
                            encrypted
                              ? 'Zuerst Verschlüsselung aus — Passphrase ersetzt ECDH für diese Nachricht.'
                              : undefined
                          }
                          onClick={() => {
                            writeDiskretSendEnabled(false)
                            writePassphraseZeitkapselModeEnabled(false)
                            writePassphraseProtectEnabled(true)
                            if (encrypted) onEncryptedChange?.(false)
                            setPrivacyToolsOpen(true)
                          }}
                          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted/70 text-muted-foreground">
                            <Lock className="h-4 w-4" aria-hidden />
                          </span>
                          Passphrase-Schutz…
                        </button>
                        <button
                          type="button"
                          disabled={sending || voiceLocksComposer || encrypted}
                          title={
                            encrypted
                              ? 'Zuerst Verschlüsselung aus — NFT-Leserecht nutzt NFT-Gate, nicht ECDH.'
                              : undefined
                          }
                          onClick={() => {
                            writeDiskretSendEnabled(false)
                            writePassphraseProtectEnabled(false)
                            writePassphraseZeitkapselModeEnabled(true)
                            if (encrypted) onEncryptedChange?.(false)
                            setPrivacyToolsOpen(true)
                          }}
                          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted/70 text-muted-foreground">
                            <KeyRound className="h-4 w-4" aria-hidden />
                          </span>
                          NFT-Leserecht…
                        </button>
                      </>
                    ) : null}
                    {showPath4Checkbox && forcedTransport === 'mesh' && !isTelegramDelivery ? (
                      <div className="space-y-1 border-t border-border/60 px-1 py-2">
                        <button
                          type="button"
                          disabled={sending || voiceLocksComposer || attachmentBarProps.compactBusy}
                          title={CHAT_MESH_LORA_IMAGES_HINT}
                          data-testid="mesh-lora-images-enabled"
                          onClick={() => {
                            if (!meshLoRaImagesEnabled) onMeshLoRaImagesEnabledChange(true)
                            closePlus()
                            openCompactFilePicker()
                          }}
                          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-100">
                            <Camera className="h-4 w-4" aria-hidden />
                          </span>
                          {attachmentBarProps.attachedLora != null
                            ? 'Anderes Funk-Bild…'
                            : 'Bilder über Funk…'}
                        </button>
                        <label
                          className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-xs font-medium text-foreground hover:bg-muted/60"
                          title={CHAT_PATH4_SELF_ARCHIVE_HINT}
                        >
                          <input
                            type="checkbox"
                            checked={meshSelfArchiveAfterLoRa}
                            onChange={(e) => {
                              onMeshSelfArchiveAfterLoRaChange(e.target.checked)
                              queueMicrotask(closePlus)
                            }}
                            data-testid="mesh-path4-self-archive"
                            className="border-border"
                          />
                          Auf Chain verankern
                        </label>
                      </div>
                    ) : null}
                  </>
                )}
              />
            ) : null}

            <textarea
              ref={messageRef}
              id="chat-composer-message"
              value={message}
              onChange={(e) => onMessageChange(e.target.value)}
              placeholder={MESSAGE_PLACEHOLDER}
              rows={4}
              className={cn(
                'min-h-[5.5rem] max-h-56 flex-1 resize-y rounded-2xl border bg-input px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary',
                !encrypted &&
                  forcedTransport === 'mesh' &&
                  [...message].length > MESH_PLAINTEXT_MAX_CHARS
                  ? 'border-red-500/70 ring-1 ring-red-500/30'
                  : 'border-border'
              )}
            />

            {voiceMemoActive ? (
              <ChatViewVoiceRecord
                slot="normal"
                density="compact"
                activeKind={voiceActiveKind}
                phase={voicePhase}
                progress01={voiceProgress01}
                maxSeconds={voiceMaxSeconds}
                normalIsOnline
                onToggle={onVoiceToggle}
                blockedStart={voiceNormalBlockedStart}
              />
            ) : null}

            {showPrimarySendButton ? (
              <button
                type="button"
                onClick={handlePrimarySend}
                disabled={primarySendDisabled}
                data-testid="chat-composer-primary-send"
                aria-label={sending || telegramBusy ? 'Wird gesendet' : 'Senden'}
                className={cn(
                  'flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed sm:min-w-[5.5rem]',
                  primarySendReady && !primarySendDisabled
                    ? 'bg-emerald-600 text-white shadow-md ring-2 ring-emerald-500/35 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400'
                    : primarySendDisabled
                      ? 'bg-muted text-muted-foreground opacity-50'
                      : isTelegramDelivery
                        ? 'bg-sky-600/80 text-white hover:bg-sky-600/90'
                        : 'border border-border bg-muted/80 text-muted-foreground hover:bg-muted'
                )}
                title={
                  isTelegramDelivery
                    ? 'Direkt per Telegram-Bot senden (kein IOTA)'
                    : primarySendDisabled && sendDisableReason
                      ? sendDisableReason
                      : encryptedOnlineSendBlocked
                        ? encryptedHandshakeStatusLabel(encryptedRecipientHandshakeStatus)
                        : forcedTransport === 'internet' && !onlineConnected
                          ? 'Online-Verbindung derzeit nicht bestätigt'
                          : undefined
                }
              >
                {sending || telegramBusy ? (
                  <RefreshCw className="h-5 w-5 animate-spin" />
                ) : (
                  <Send className="h-5 w-5" />
                )}
                <span className="hidden sm:inline">{sending || telegramBusy ? '…' : 'Senden'}</span>
              </button>
            ) : null}

            {sending ? (
              <button
                type="button"
                onClick={onCancelSend}
                data-testid="chat-composer-cancel-send"
                className="shrink-0 rounded-full border border-border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-muted"
              >
                Stop
              </button>
            ) : null}
          </div>

          {primarySendDisabled && sendDisableReason && !sending && !telegramBusy ? (
            <div className="mt-2 space-y-1.5" role="status">
              <p className="text-xs text-amber-800 dark:text-amber-200">{sendDisableReason}</p>
              {onOpenGroupSettings &&
              isGroupChannel &&
              (groupEncNeedsTeamKey || (groupMailboxInternetChain && !groupTeamBroadcastReady)) ? (
                <button
                  type="button"
                  onClick={() => onOpenGroupSettings()}
                  className="text-xs font-semibold text-primary underline-offset-2 hover:underline"
                >
                  Gruppe verwalten öffnen
                </button>
              ) : null}
            </div>
          ) : null}
          {encryptedOnlineSendBlocked && !primarySendDisabled ? (
            <p className="mt-2 text-xs text-amber-800 dark:text-amber-200" role="status">
              {encryptedHandshakeStatusLabel(encryptedRecipientHandshakeStatus)}
            </p>
          ) : null}
        </div>

        {loraOnlineFallbackOffer ? (
          <div className="mb-3 rounded-lg border border-amber-600/45 bg-amber-950/30 p-3 space-y-2 dark:bg-amber-950/20">
            <p className="text-xs font-semibold text-amber-900 dark:text-amber-100">
              Funk (LoRa/Mesh) hat nicht gesendet
            </p>
            <p className="text-xs text-amber-900/85 dark:text-amber-100/90">{loraOnlineFallbackOffer.reasonLabel}</p>
            <p className="text-xs text-muted-foreground">
              Ohne deine ausdrückliche Zustimmung wird <strong className="text-foreground">nicht</strong> auf
              Internet/IOTA gewechselt. Erst der untere Button sendet LUMA+CHROMA als zwei Online-Nachrichten.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={sending}
                onClick={() => void onSend()}
                className="rounded-lg border border-border bg-background px-4 py-2 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
              >
                Fehlende Teile nochmal senden
              </button>
              <button
                type="button"
                disabled={sending || apiStatus?.locked}
                onClick={() => void onConfirmLoraOnline()}
                className="rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Trotzdem über Online (IOTA) senden
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={onDismissLoraOnlineFallback}
                className="rounded-lg border border-border bg-background px-4 py-2 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
              >
                Abbrechen
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={() => setShowLoraChunkDetails((v) => !v)}
                className="rounded-lg border border-border bg-background px-4 py-2 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
              >
                {showLoraChunkDetails ? 'Details ausblenden' : 'Details'}
              </button>
            </div>
            {showLoraChunkDetails ? (
              <div className="rounded-md border border-border bg-background/60 px-3 py-2 text-xs text-muted-foreground">
                <div className="font-medium text-foreground">Chunk-Status (heuristisch)</div>
                <div className="mt-1 font-mono">LUMA: {loraRetryDetails.luma}</div>
                <div className="font-mono">CHROMA: {loraRetryDetails.chroma}</div>
              </div>
            ) : null}
          </div>
        ) : null}

        {isPrivate && offlineMailboxQueuePending > 0 ? (
          <div
            className={cn(
              'mb-3 flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-xs',
              !sessionKeysReady || vaultLocked || /tresor gesperrt/i.test(offlineMailboxQueueErrorHint)
                ? 'border-red-500/45 bg-red-950/25 text-red-950 dark:border-red-500/40 dark:bg-red-950/30 dark:text-red-50'
                : 'border-amber-600/45 bg-amber-950/25 text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/30 dark:text-amber-50'
            )}
            role="status"
            aria-live="polite"
          >
            <span
              className={cn(
                'inline-flex items-center gap-1.5 font-semibold',
                !sessionKeysReady || vaultLocked || /tresor gesperrt/i.test(offlineMailboxQueueErrorHint)
                  ? 'text-red-900 dark:text-red-100'
                  : 'text-amber-900 dark:text-amber-100'
              )}
            >
              <ListOrdered className="h-3.5 w-3.5 shrink-0" aria-hidden />
              Mailbox-Warteschlange
            </span>
            <span
              className={cn(
                'rounded-full px-2 py-0.5 font-mono text-[11px] font-bold text-white tabular-nums',
                !sessionKeysReady || vaultLocked || /tresor gesperrt/i.test(offlineMailboxQueueErrorHint)
                  ? 'bg-red-600/90 dark:bg-red-500/90'
                  : 'bg-amber-600/90 dark:bg-amber-500/90'
              )}
              title="Lokal zwischengespeicherte Sendeversuche (Opt-in: localStorage morgendrot.offlineMailboxQueue = 1)"
            >
              {offlineMailboxQueuePending}
            </span>
            {!sessionKeysReady || vaultLocked || /tresor gesperrt/i.test(offlineMailboxQueueErrorHint) ? (
              <span className="w-full leading-snug text-red-900/95 dark:text-red-100/95">
                {!sessionKeysReady || vaultLocked ? (
                  <>
                    <strong className="font-semibold">Schlüssel nicht in der Sitzung</strong> — die Basis kann nicht
                    signieren (Badge: „Tresor: Keys fehlen“ oder „gesperrt“). Startseite →{' '}
                    <strong>Tresor entsperren</strong>, dann „Aktualisieren“ oder „Warteschlange leeren“.
                  </>
                ) : (
                  <>
                    Letzter Fehler: <span className="font-mono">{offlineMailboxQueueErrorHint}</span> — vermutlich
                    veraltet. <strong>Tresor entsperren</strong>, dann „Aktualisieren“ oder Warteschlange leeren.
                  </>
                )}
              </span>
            ) : (
              <span className="text-amber-900/90 dark:text-amber-100/90">
                {offlineMailboxQueuePending === 1
                  ? 'Eine Nachricht wartet auf die Basis — wird mit dem Status-Takt erneut versucht.'
                  : `${offlineMailboxQueuePending} Nachrichten warten auf die Basis — werden mit dem Status-Takt erneut versucht.`}
              </span>
            )}
            {offlineMailboxQueueUntrustedTimeCount > 0 ? (
              <span className="w-full text-[11px] leading-snug text-amber-900/85 dark:text-amber-100/85">
                Bei {offlineMailboxQueueUntrustedTimeCount}{' '}
                {offlineMailboxQueueUntrustedTimeCount === 1 ? 'Eintrag' : 'Einträgen'} war die Gerätezeit beim
                Einreihen nicht verifiziert (§ H.6c — weder frischer Server-Zeitstempel noch GPS-UTC); für spätere
                Attestation/Export gespeichert als <span className="font-mono">timeIsTrusted: false</span>.
              </span>
            ) : null}
            {offlineMailboxQueueBackoffCount > 0 &&
            !(
              !sessionKeysReady ||
              vaultLocked ||
              /tresor gesperrt/i.test(offlineMailboxQueueErrorHint)
            ) ? (
              <span className="w-full text-[11px] leading-snug text-amber-900/85 dark:text-amber-100/85">
                {offlineMailboxQueueBackoffCount === 1
                  ? '1 Eintrag wartet im Backoff-Zeitfenster vor dem nächsten Versuch.'
                  : `${offlineMailboxQueueBackoffCount} Einträge warten im Backoff vor dem nächsten Versuch.`}
              </span>
            ) : null}
            {offlineMailboxQueueErrorHint ? (
              <span
                className="w-full font-mono text-[10px] leading-snug text-amber-900/80 dark:text-amber-100/80"
                title="Letzte gespeicherte Fehlermeldung aus einem Warteschlangen-Versuch"
              >
                Letzte Meldung: {offlineMailboxQueueErrorHint}
              </span>
            ) : null}
            {(!sessionKeysReady || vaultLocked) && onNavigateHomeWhenLocked ? (
              <button
                type="button"
                onClick={onNavigateHomeWhenLocked}
                className="inline-flex items-center gap-1 rounded-md border border-red-700/50 bg-red-100/80 px-2 py-1 text-[11px] font-semibold text-red-950 hover:bg-red-100 dark:border-red-400/40 dark:bg-red-900/50 dark:text-red-50"
              >
                Tresor entsperren
              </button>
            ) : null}
            {onManualRefresh ? (
              <button
                type="button"
                onClick={() => void onManualRefresh()}
                className="inline-flex items-center gap-1 rounded-md border border-amber-700/40 bg-amber-100/70 px-2 py-1 text-[11px] font-medium text-amber-900 hover:bg-amber-100 dark:border-amber-300/30 dark:bg-amber-900/40 dark:text-amber-100 dark:hover:bg-amber-900/55"
                title="Status neu holen und Warteschlangen sofort erneut anstoßen"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Aktualisieren
              </button>
            ) : null}
            {onRemoveOfflineMailboxQueueItems && offlineMailboxQueueItems.length > 0 ? (
              <button
                type="button"
                onClick={() => onRemoveOfflineMailboxQueueItems(offlineMailboxQueueItems.map((q) => q.id))}
                className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium hover:bg-muted"
              >
                Warteschlange leeren
              </button>
            ) : null}
            {offlineMailboxQueueItems.length > 0 ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowQueueItems((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-md border border-amber-700/40 bg-amber-100/70 px-2 py-1 text-[11px] font-medium text-amber-900 hover:bg-amber-100 dark:border-amber-300/30 dark:bg-amber-900/40 dark:text-amber-100 dark:hover:bg-amber-900/55"
                >
                  {showQueueItems ? 'Auswahl schließen' : 'Einträge auswählen'}
                </button>
                {showQueueItems ? (
                  <div className="w-full rounded-md border border-amber-700/30 bg-amber-100/40 p-2 text-[11px] dark:bg-amber-900/30">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedQueueIds(offlineMailboxQueueItems.map((q) => q.id))}
                        className="rounded border border-amber-700/35 px-2 py-1"
                      >
                        Alle
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedQueueIds([])}
                        className="rounded border border-amber-700/35 px-2 py-1"
                      >
                        Keine
                      </button>
                      <button
                        type="button"
                        disabled={selectedQueueIds.length === 0 || !onRemoveOfflineMailboxQueueItems}
                        onClick={() => {
                          onRemoveOfflineMailboxQueueItems?.(selectedQueueIds)
                          setSelectedQueueIds([])
                        }}
                        className="rounded border border-red-700/40 bg-red-100/70 px-2 py-1 font-medium text-red-900 disabled:opacity-50 dark:bg-red-900/35 dark:text-red-100"
                      >
                        Ausgewählte löschen
                      </button>
                    </div>
                    <div className="max-h-40 space-y-1 overflow-auto">
                      {offlineMailboxQueueItems.map((q) => (
                        <label key={q.id} className="flex items-start gap-2 rounded border border-amber-700/20 px-2 py-1">
                          <input
                            type="checkbox"
                            checked={selectedQueueIds.includes(q.id)}
                            onChange={(e) =>
                              setSelectedQueueIds((prev) =>
                                e.target.checked ? [...prev, q.id] : prev.filter((id) => id !== q.id)
                              )
                            }
                          />
                          <span className="font-mono">
                            {new Date(q.createdAt).toLocaleTimeString()} · {q.recipient.slice(0, 10)}… · tries:{q.attempts}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
        ) : null}

        {status === 'error' &&
        attachmentBarProps.attachedLora != null &&
        forcedTransport === 'mesh' &&
        isPrivate ? (
          <div
            className="mb-2 flex flex-wrap items-center gap-2 rounded-lg border border-amber-600/45 bg-amber-950/25 px-3 py-2"
            role="status"
            data-testid="mesh-lora-resend-bar"
          >
            <p className="min-w-0 flex-1 text-xs text-amber-950 dark:text-amber-50">
              Übertragung unvollständig — Bild bleibt angehängt (kein neues Kodieren nötig).
            </p>
            <button
              type="button"
              disabled={sending || attachmentBarProps.compactBusy}
              onClick={() => {
                if (!meshLoRaImagesEnabled) onMeshLoRaImagesEnabledChange(true)
                void onSend({ forceMeshLoRaImages: true })
              }}
              data-testid="mesh-lora-resend"
              className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              Nochmals senden
            </button>
          </div>
        ) : null}

        <div
          className="min-h-[1.75rem] w-full text-sm leading-snug"
          aria-live="polite"
          aria-atomic="true"
          data-testid="chat-composer-send-status"
        >
          {status !== 'idle' ? (
            <p
              className={cn(
                'flex items-start gap-1.5 font-medium',
                status === 'success' ? 'text-emerald-400' : 'text-red-400'
              )}
            >
              {status === 'success' ? (
                <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              )}
              <span className="min-w-0 break-words">{statusMsg}</span>
            </p>
          ) : null}
        </div>
      </div>
    </div>
  )
}
