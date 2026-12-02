'use client'

import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { flushSync } from 'react-dom'
import { fetchStatus, unlockBackend, fetchHelp, vaultLockCommand, type ApiStatus } from '@/frontend/lib/api'
import {
  fetchWalletBalances,
  mergeWalletBalancesIntoApiStatus,
} from '@/frontend/lib/api/wallet-balances'
import { getDirectChainFieldIdsFromLs } from '@/frontend/lib/direct-iota-chain-context'
import type { ProjectType, ProjectVariant } from '@/frontend/lib/types'
import {
  type DashboardActiveView,
  type DashboardFeatureDef,
  DASHBOARD_ACTIVE_VIEW_SESSION_KEY,
  parseDashboardActiveView,
  persistDashboardActiveView,
} from '@/frontend/lib/dashboard-active-view'
import { primeSettingsCategory, type SettingsCategoryId } from '@/frontend/lib/settings-navigation'
import {
  type DashboardUnlockMode,
  SIGNER_IMPORT_REQUIRED_CODE,
  isPlausibleSdkImport,
  isVaultUnlockButtonDisabled,
  normalizeSignerWords,
} from '@/frontend/lib/dashboard-unlock'
import { isPwaStandaloneDisplay, readShowAllTilesPref, writeShowAllTilesPref } from '@/frontend/lib/dashboard-prefs'
import {
  notifyFirstStepsPrefChanged,
  readFirstStepsVisible,
  writeFirstStepsVisible,
} from '@/frontend/lib/dashboard-first-steps-pref'
import { recordSeenMyAddress } from '@/frontend/lib/my-address-local-history'
import type { MeshPathMode } from '@/frontend/components/mesh-status'
import { tryApplyPendingInitialProfileFromStorage } from '@/frontend/lib/initial-profile-import'
import { resolveConnectedAddresses } from '@/frontend/lib/connected-peers-snapshot'
import { canFetchHandshakesViaDirectIota } from '@/frontend/lib/direct-iota-handshake-fetch'
import { hasCachedHandshakeOffers } from '@/frontend/lib/handshake-offers-cache'
import { isStandaloneMessengerWithoutBasis } from '@/frontend/lib/dashboard-basis-offline-hint'
import { isCapacitorNativePlatform } from '@/frontend/lib/capacitor-platform'
import {
  isBrowserSessionSignerReady,
  isMessengerVaultSessionComplete,
  messengerVaultUiShouldStayLocked,
} from '@/frontend/lib/messenger-session-keys-ready'
import { resolveStandaloneDeviceLocked } from '@/frontend/lib/capacitor-standalone-bootstrap'
import { markOnboardingStepComplete, readOnboardingProgress } from '@/frontend/lib/onboarding-progress-store'
import {
  clearStuckRadixBodyLock,
  isNativeVaultOverlayOpen,
  purgeOrphanRadixOverlays,
  releaseStuckModalPointerEvents,
  scheduleReleaseStuckModalPointerEvents,
} from '@/frontend/lib/release-modal-pointer-events'
import { forceReleaseNativeBodyLock } from '@/frontend/components/native-modal-shell'
import {
  clearDirectIotaSessionSigner,
  clearDirectIotaSessionSignerOnLock,
  getDirectIotaSessionSigner,
  getDirectIotaSessionSignerAddress,
  hasPersistedDirectIotaSessionSigner,
  restoreDirectIotaSessionSignerFromEncryptedStorage,
} from '@/frontend/lib/direct-iota-mnemonic-session'
import {
  activateStandaloneHelperWallet,
  getStandaloneHelperReadiness,
  HELPER_SEED_SETUP_REQUEST_EVENT,
  notifyStandaloneWalletActivated,
  STANDALONE_HANDOFF_APPLIED_EVENT,
  STANDALONE_WALLET_UNLOCKED_EVENT,
  shouldShowHelperSeedSetupDialog,
} from '@/frontend/lib/handoff-standalone-ready'
import {
  syncDirectIotaSessionSignerAfterVaultUnlock,
  tryAutoRestoreDirectIotaSessionSigner,
  tryAutoRestoreDirectIotaSessionSignerAsync,
  tryAutoRestoreDirectChatEcdhPrivateKey,
  shouldAutoRestoreSessionSignerForMainnet,
} from '@/frontend/lib/direct-iota-vault-unlock-sync'
import { syncMainnetKeysAfterBackendUnlock, ensureBackendVaultKeysInSession } from '@/frontend/lib/dashboard-vault-key-sync'
import { vaultSave } from '@/frontend/lib/api/vault-commands'
import { playUiTone, primeAudioFromUserGesture } from '@/frontend/lib/ui-tap-feedback'
import {
  getIncludeSdkMnemonicInBackup,
  setIncludeSdkMnemonicInBackup as persistIncludeSdkMnemonicInBackup,
} from '@/frontend/lib/vault-sdk-mnemonic-preference'
import { reconcileWalletIdentityWithServer } from '@/frontend/lib/wallet-identity-reconcile'
import { readLocalHandoffAppliedSnapshot } from '@/frontend/lib/handoff-local-apply'
import {
  isStandaloneEinsatzPath,
  isStandaloneSoloPath,
  STANDALONE_ONBOARDING_CHANGED_EVENT,
  STANDALONE_SOLO_WALLET_SETUP_REQUEST_EVENT,
} from '@/frontend/lib/standalone-onboarding'
import { DIRECT_IOTA_UI_CHANGED } from '@/frontend/lib/direct-iota-ui-events'
import { clearDirectChatEcdhKeyMaterial } from '@/frontend/lib/direct-chat-ecdh-session'
import { wipeLocalPassphraseStoresOnLock } from '@/frontend/lib/privacy-lock-wipe'
import { unlockLocalSecretVaults } from '@/frontend/lib/local-secret-vaults'
import { hydrateVaultPasswordSessionFromTab } from '@/frontend/lib/vault-password-session'
import { readVaultIdleLockMinutes } from '@/frontend/lib/vault-idle-lock-pref'
import { preferUnlockModeWhenLocalVaultExists } from '@/frontend/lib/vault-unlock-mode-prefer'
import {
  parseDashboardUrlDeeplink,
  stripDashboardUrlDeeplinkSearch,
} from '@/frontend/lib/dashboard-url-deeplink'
import { decideVaultUiLockFromStatusPoll } from '@/frontend/lib/vault-status-poll-lock'
import { isPrivacySoftLocked, setPrivacySoftLocked } from '@/frontend/lib/privacy-soft-lock'
import {
  getVaultPasswordSession,
  setVaultPasswordSession,
} from '@/frontend/lib/vault-password-session'
import { useContactDirectory } from '@/frontend/hooks/use-contact-directory'
import { readContactFavorites } from '@/frontend/lib/contact-phonebook-meta-store'
import { useChatViewPendingHandshakes, OPEN_MESSENGER_INBOX_EVENT } from '@/frontend/hooks/use-chat-view-pending-handshakes'
import { useOfflineStatus } from '@/frontend/hooks/use-offline-status'
import type { ChatViewVaultBannerActions } from '@/frontend/components/chat-view-chat-header'

const EMPTY_CONNECTED_ADDRESSES: string[] = []

/** Status-Poll ohne Saldo darf Direkt-RPC-Saldo nicht verwerfen (Solo-APK-Flackern). */
function preserveWalletBalanceFields<T extends ApiStatus>(
  next: T,
  prev: (ApiStatus & { error?: string }) | null
): T {
  if (!prev?.walletNativeIotaBalance || next.walletNativeIotaBalance) return next
  return {
    ...next,
    walletNativeIotaBalance: prev.walletNativeIotaBalance,
    walletNativeIotaBalanceTestnet: prev.walletNativeIotaBalanceTestnet ?? next.walletNativeIotaBalanceTestnet,
    walletNativeIotaBalanceMainnet: prev.walletNativeIotaBalanceMainnet ?? next.walletNativeIotaBalanceMainnet,
    walletNativeIotaBalanceNetwork: prev.walletNativeIotaBalanceNetwork ?? next.walletNativeIotaBalanceNetwork,
    walletNativeIotaBalanceFetchFailed:
      prev.walletNativeIotaBalanceFetchFailed ?? next.walletNativeIotaBalanceFetchFailed,
    myAddressFull: next.myAddressFull || prev.myAddressFull,
    myAddress: next.myAddress || prev.myAddress,
  }
}

const VAULT_ALREADY_UNLOCKED_RE = /Bereits entsperrt/i

export type UseDashboardSessionOptions = {
  /** Feature-Liste für Wiederherstellung der letzten Kachel-Ansicht aus sessionStorage. */
  restoreFeatures: readonly DashboardFeatureDef[]
}

export function useDashboardSession(options: UseDashboardSessionOptions) {
  const [activeView, setActiveView] = useState<DashboardActiveView | null>(null)
  const [connected, setConnected] = useState<boolean | null>(null)
  const [networkInfo, setNetworkInfo] = useState('')
  /** Bis zum ersten Status-Poll: Tresor als gesperrt annehmen (kein Dashboard ohne Entsperren). */
  const [locked, setLocked] = useState(true)
  /** Verhindert Login-Dialog-Flash nach F5, bevor bekannt ist ob API-Tresor noch offen ist. */
  const [statusPollAttempted, setStatusPollAttempted] = useState(false)
  const [backendReachable, setBackendReachable] = useState<boolean | null>(null)
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [signerImport, setSignerImport] = useState('')
  const [signerImportConfirm, setSignerImportConfirm] = useState('')
  const [unlockMode, setUnlockMode] = useState<DashboardUnlockMode>('vault')
  const [showSignerImportOpen, setShowSignerImportOpen] = useState(false)
  const [includeSdkMnemonicInBackup, setIncludeSdkMnemonicInBackupState] = useState(() =>
    getIncludeSdkMnemonicInBackup()
  )
  const [unlockError, setUnlockError] = useState('')
  const [unlocking, setUnlocking] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [helpText, setHelpText] = useState('')
  const [helpLoading, setHelpLoading] = useState(false)
  const [role, setRole] = useState('')
  const [myAddress, setMyAddress] = useState('')
  const [showAllTiles, setShowAllTiles] = useState(false)
  const [rpcProxyActive] = useState(false)
  const [apiSnapshot, setApiSnapshot] = useState<(ApiStatus & { error?: string }) | null>(null)
  const [initialProfileBanner, setInitialProfileBanner] = useState<string | null>(null)
  const [firstStepsVisible, setFirstStepsVisible] = useState(true)
  const [phonebookNavRequest, setPhonebookNavRequest] = useState(0)
  const [mainnetSignerHint, setMainnetSignerHint] = useState<string | null>(null)
  const [sessionSignerSyncOpen, setSessionSignerSyncOpen] = useState(false)
  const [sessionSignerSyncBusy, setSessionSignerSyncBusy] = useState(false)
  const [sessionSignerSyncError, setSessionSignerSyncError] = useState('')

  const prevLockedRef = useRef(false)
  const vaultHasLocalRef = useRef(false)
  const signerIsSdkRef = useRef(false)
  /** User hat im Dialog bewusst „Neu anlegen“ gewählt — Race-Korrektur nicht überschreiben. */
  const unlockModeUserChoseCreateRef = useRef(false)
  const restoredDashboardViewRef = useRef(false)
  /** Hält Entsperr-Dialog offen, bis Keys in der Sitzung sind (Poll setzt sonst locked=false). */
  const vaultUnlockRequestedRef = useRef(false)
  /** Entsperrt und stabil — verhindert kurzen Login-Dialog bei einem transienten locked-Poll. */
  const sessionUnlockedStableRef = useRef(false)
  const lockPollStreakRef = useRef(0)
  /** Seed-Dialog ausdrücklich geöffnet — Status-Poll darf ihn nicht gleich wieder zumachen. */
  const holdFullVaultRef = useRef(false)
  const [sessionSignerAllowFull, setSessionSignerAllowFull] = useState(false)
  /** Verhindert vorzeitiges setLocked(false) aus Status-Poll während Profil-Anlegen läuft. */
  const standaloneUnlockInFlightRef = useRef(false)

  const applyLockedFromStatusPoll = useCallback(
    (defaultLocked: boolean, res: { locked?: boolean; hasKeys?: boolean }) => {
      if (standaloneUnlockInFlightRef.current) return
      if (holdFullVaultRef.current) {
        if (getDirectIotaSessionSigner()) {
          holdFullVaultRef.current = false
          setSessionSignerAllowFull(false)
        } else {
          setLocked(true)
          return
        }
      }
      const browserReady = isBrowserSessionSignerReady(false)
      const sessionComplete = isMessengerVaultSessionComplete(res, browserReady)

      if (vaultUnlockRequestedRef.current) {
        if (sessionComplete) {
          vaultUnlockRequestedRef.current = false
          sessionUnlockedStableRef.current = true
          lockPollStreakRef.current = 0
          setLocked(false)
        } else {
          setLocked(true)
        }
        return
      }

      if (messengerVaultUiShouldStayLocked(res, browserReady)) {
        const d = decideVaultUiLockFromStatusPoll({
          stayLockedHint: true,
          apiLocked: res.locked === true,
          sessionWasStable: sessionUnlockedStableRef.current,
          streak: lockPollStreakRef.current,
        })
        lockPollStreakRef.current = d.nextStreak
        if (d.clearStable) sessionUnlockedStableRef.current = false
        if (d.lockUi) setLocked(true)
        return
      }

      if (!defaultLocked) {
        lockPollStreakRef.current = 0
        sessionUnlockedStableRef.current = true
        setLocked(false)
        return
      }
      lockPollStreakRef.current += 1
      if (!sessionUnlockedStableRef.current || lockPollStreakRef.current >= 2) {
        sessionUnlockedStableRef.current = false
        setLocked(true)
      }
    },
    []
  )

  useEffect(() => {
    setIncludeSdkMnemonicInBackupState(getIncludeSdkMnemonicInBackup())
  }, [])

  const setIncludeSdkMnemonicInBackup = useCallback((value: boolean) => {
    setIncludeSdkMnemonicInBackupState(value)
    persistIncludeSdkMnemonicInBackup(value)
  }, [])

  useEffect(() => {
    const prev = prevLockedRef.current
    prevLockedRef.current = locked
    if (locked && !prev) {
      void wipeLocalPassphraseStoresOnLock()
      restoredDashboardViewRef.current = false
      unlockModeUserChoseCreateRef.current = false
      setUnlockError('')
      setSignerImport('')
      setSignerImportConfirm('')
      setPassword('')
      setPasswordConfirm('')
      setShowSignerImportOpen(false)
      if (isStandaloneMessengerWithoutBasis() && readLocalHandoffAppliedSnapshot()) {
        if (isStandaloneSoloPath()) {
          setUnlockMode(hasPersistedDirectIotaSessionSigner() ? 'vault' : 'create')
          setShowSignerImportOpen(false)
        } else {
          setUnlockMode('import')
          setShowSignerImportOpen(true)
        }
      } else if (isStandaloneMessengerWithoutBasis() && isStandaloneSoloPath()) {
        setUnlockMode(hasPersistedDirectIotaSessionSigner() ? 'vault' : 'create')
        setShowSignerImportOpen(false)
      } else {
        const hasVault = vaultHasLocalRef.current
        const sdk = signerIsSdkRef.current
        setUnlockMode(hasVault ? 'vault' : sdk ? 'create' : 'vault')
      }
    }
  }, [locked])

  useEffect(() => {
    if (!locked) return
    if (isStandaloneMessengerWithoutBasis() && readLocalHandoffAppliedSnapshot() && !isStandaloneSoloPath()) return
    const s = apiSnapshot?.signer
    if (s != null && s !== 'sdk' && unlockMode === 'import') {
      setUnlockMode('vault')
      setShowSignerImportOpen(false)
    }
  }, [apiSnapshot?.signer, unlockMode, locked])

  /** Race: locked=true vor Status-Poll → fälschlich create; sobald hasLocal bekannt → vault. */
  useEffect(() => {
    const next = preferUnlockModeWhenLocalVaultExists({
      locked,
      hasLocalVault: apiSnapshot?.vaultStatus?.hasLocal === true || vaultHasLocalRef.current,
      unlockMode,
      userChoseCreate: unlockModeUserChoseCreateRef.current,
    })
    if (next) setUnlockMode(next)
  }, [locked, unlockMode, apiSnapshot?.vaultStatus?.hasLocal])

  useEffect(() => {
    setShowAllTiles(readShowAllTilesPref())
    setFirstStepsVisible(readFirstStepsVisible())
  }, [])

  /** F5/HMR: Browser-Vault-PW aus Tab-sessionStorage → Sidecars wieder öffnen (API bleibt ggf. schon offen). */
  useEffect(() => {
    const pw = hydrateVaultPasswordSessionFromTab()
    if (!pw) return
    void unlockLocalSecretVaults(pw).then((secrets) => {
      if (!secrets.ok) {
        console.warn('[vault] Tab-Session Sidecar-Unlock:', secrets.errors.join('; '))
      }
    })
  }, [])

  /**
   * Nach F5: API oft schon offen, RAM-Signer weg.
   * Mit Tab-PW still nachladen — sonst nur ein Passwort-Dialog (Session-Signer), kein Login-Stack.
   */
  useEffect(() => {
    if (!statusPollAttempted) return
    if (apiSnapshot?.locked === true) return
    if (apiSnapshot?.hasKeys !== true && !isStandaloneMessengerWithoutBasis()) return
    if (getDirectIotaSessionSigner()) return
    if (sessionSignerSyncOpen || unlocking) return
    const pw = getVaultPasswordSession()
    if (!pw) {
      /** Nur wenn API-Tresor klar offen — sonst normaler Login nach Poll.
       * `locked === true` ist oben schon early-return; hier reicht hasKeys. */
      if (apiSnapshot?.hasKeys === true) {
        setSessionSignerSyncOpen(true)
      }
      return
    }
    let cancelled = false
    void (async () => {
      const { mainnetSignerHint: hint } = await syncMainnetKeysAfterBackendUnlock({
        vaultPassword: pw,
        apiSigner: apiSnapshot?.signer,
        expectedAddress:
          (apiSnapshot?.myAddressFull || apiSnapshot?.myAddress || myAddress).trim() || undefined,
      })
      if (cancelled) return
      if (hint) {
        setMainnetSignerHint(hint)
        setSessionSignerSyncOpen(true)
        return
      }
      await unlockLocalSecretVaults(pw)
      setLocked(false)
      sessionUnlockedStableRef.current = true
      vaultUnlockRequestedRef.current = false
      window.dispatchEvent(new Event(DIRECT_IOTA_UI_CHANGED))
      await checkStatus()
    })()
    return () => {
      cancelled = true
    }
    // bewusst schmal: nur nach erstem Poll / Snapshot-Lock-Änderung (F5-Bootstrap)
  }, [statusPollAttempted, apiSnapshot?.locked, apiSnapshot?.hasKeys])

  useEffect(() => {
    const sync = () => setFirstStepsVisible(readFirstStepsVisible())
    window.addEventListener('storage', sync)
    window.addEventListener('morgendrot-dashboard-first-steps-changed', sync)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener('morgendrot-dashboard-first-steps-changed', sync)
    }
  }, [])

  const dismissFirstStepsBar = () => {
    writeFirstStepsVisible(false)
    notifyFirstStepsPrefChanged()
    setFirstStepsVisible(false)
  }

  const isBossRole = (role || '').toLowerCase() === 'boss'

  const hasValidMyAddressForBalance =
    /^0x[a-fA-F0-9]{64}$/i.test(
      (
        apiSnapshot?.myAddressFull ||
        getDirectIotaSessionSignerAddress() ||
        getDirectChainFieldIdsFromLs().senderAddress ||
        ''
      ).trim()
    ) === true

  const setShowAllTilesPersist = (value: boolean) => {
    setShowAllTiles(value)
    writeShowAllTilesPref(value)
  }

  const checkStatus = useCallback(async () => {
    let res: Awaited<ReturnType<typeof fetchStatus>>
    try {
      res = await fetchStatus()
    } catch (e) {
      console.warn('[status] Unerwarteter Fehler beim Status-Poll.', e)
      setBackendReachable(false)
      setConnected(false)
      return
    }
    if ('pollClockHint' in res) {
      const { pollClockHint: _hint, ...snap } = res
      // Status-Fallback (Solo) hat keine Saldo-Felder — vorherigen Direkt-RPC-Saldo behalten,
      // sonst flackert die Wallet-UI alle paar Sekunden auf „Saldo wird geladen…“.
      setApiSnapshot((prev) => preserveWalletBalanceFields(snap, prev))
    } else {
      setApiSnapshot((prev) => preserveWalletBalanceFields(res, prev))
    }

    const liveBackend = 'pollClockHint' in res && res.backendRunning === true
    const standaloneWithoutBasis = isStandaloneMessengerWithoutBasis()
    const offlineSnapshot =
      'pollClockHint' in res &&
      !liveBackend &&
      (standaloneWithoutBasis || res.fromLocalHandoff === true || res.fromCache === true)

    if ('pollClockHint' in res && (liveBackend || offlineSnapshot)) {
      setStatusPollAttempted(true)
      setBackendReachable(liveBackend)
      setConnected(liveBackend ? !!res.connected : false)
      setNetworkInfo(
        res.rpcUrlLabel ||
          res.network ||
          (liveBackend ? 'IOTA Rebased' : 'Standalone (Direkt-RPC)')
      )

      if (liveBackend) {
        const serverAddr = (res.myAddressFull || res.myAddress || '').trim()
        reconcileWalletIdentityWithServer(serverAddr)
        if (!res.locked && res.signer === 'sdk') {
          await tryAutoRestoreDirectIotaSessionSignerAsync(serverAddr || undefined)
        }
        applyLockedFromStatusPoll(!!res.locked, res)
        vaultHasLocalRef.current = res.vaultStatus?.hasLocal === true
        signerIsSdkRef.current = res.signer === 'sdk'
      } else if (standaloneWithoutBasis) {
        if (!resolveStandaloneDeviceLocked()) {
          await tryAutoRestoreDirectIotaSessionSignerAsync()
        }
        applyLockedFromStatusPoll(resolveStandaloneDeviceLocked(), res)
        vaultHasLocalRef.current = false
        signerIsSdkRef.current = true
      } else {
        const serverAddr = (res.myAddressFull || res.myAddress || '').trim()
        reconcileWalletIdentityWithServer(serverAddr)
        if (!res.locked && res.signer === 'sdk') {
          await tryAutoRestoreDirectIotaSessionSignerAsync(serverAddr || undefined)
        }
        applyLockedFromStatusPoll(!!res.locked, res)
        vaultHasLocalRef.current = res.vaultStatus?.hasLocal === true
        signerIsSdkRef.current = res.signer === 'sdk'
      }

      if (!res.locked && res.signer === 'sdk' && shouldAutoRestoreSessionSignerForMainnet()) {
        if (getDirectIotaSessionSigner()) {
          setMainnetSignerHint(null)
        } else if (!getDirectIotaSessionSigner()) {
          setMainnetSignerHint(
            'Mainnet-Direkt-Send: Session-Signer fehlt im Browser — mit Vault-Passwort nachladen (Tresor ist bereits entsperrt).'
          )
        }
      } else if (!res.locked && res.signer === 'sdk' && getDirectIotaSessionSigner()) {
        setMainnetSignerHint(null)
      }

      if (!res.locked) {
        void tryAutoRestoreDirectChatEcdhPrivateKey()
      }

      setRole(res.role || '')
      const addrFromChain =
        getDirectIotaSessionSignerAddress() || getDirectChainFieldIdsFromLs().senderAddress || ''
      const addrFull =
        (res.myAddressFull || '').trim() ||
        (/^0x[a-fA-F0-9]{64}$/i.test(addrFromChain) ? addrFromChain : '')
      const addrLine = addrFull || (res.myAddress || '').trim()
      setMyAddress(addrLine)
      if (addrFull && /^0x[a-fA-F0-9]{64}$/i.test(addrFull)) {
        recordSeenMyAddress(addrFull)
        if (!(res.myAddressFull || '').trim()) {
          setApiSnapshot((prev) =>
            prev
              ? {
                  ...prev,
                  myAddressFull: addrFull,
                  myAddress: `${addrFull.slice(0, 10)}…${addrFull.slice(-6)}`,
                }
              : prev
          )
        }
      }
      if (standaloneWithoutBasis && addrFull) {
        void fetchWalletBalances().then((bal) => {
          if (!bal.ok) return
          setApiSnapshot((prev) => mergeWalletBalancesIntoApiStatus(prev, bal))
        })
      }
    } else {
      setStatusPollAttempted(true)
      setBackendReachable(false)
      setConnected(false)
      if (standaloneWithoutBasis) {
        setLocked(resolveStandaloneDeviceLocked())
        signerIsSdkRef.current = true
      }
    }
  }, [applyLockedFromStatusPoll])

  useEffect(() => {
    void checkStatus()
    const inChat = activeView?.type === 'chat'
    const ms = backendReachable === false ? 3_000 : inChat ? 20_000 : 12_000
    const interval = window.setInterval(() => void checkStatus(), ms)
    const onApiBase = () => void checkStatus()
    const onDirectIotaUi = () => void checkStatus()
    window.addEventListener('morgendrot.apiBaseChanged', onApiBase)
    window.addEventListener(DIRECT_IOTA_UI_CHANGED, onDirectIotaUi)
    const onHandoffApplied = () => {
      void checkStatus()
      if (shouldShowHelperSeedSetupDialog()) {
        window.dispatchEvent(new CustomEvent(HELPER_SEED_SETUP_REQUEST_EVENT))
      }
      sessionUnlockedStableRef.current = false
      lockPollStreakRef.current = 0
      setLocked(resolveStandaloneDeviceLocked())
    }
    window.addEventListener(STANDALONE_HANDOFF_APPLIED_EVENT, onHandoffApplied)
    const onOnboardingChanged = () => {
      void checkStatus()
      if (getDirectIotaSessionSigner()) {
        sessionUnlockedStableRef.current = true
        lockPollStreakRef.current = 0
        setLocked(false)
        return
      }
      sessionUnlockedStableRef.current = false
      lockPollStreakRef.current = 0
      setLocked(resolveStandaloneDeviceLocked())
    }
    const onSoloWalletSetup = () => {
      setUnlockMode(hasPersistedDirectIotaSessionSigner() ? 'vault' : 'create')
      setShowSignerImportOpen(false)
      setUnlockError('')
      vaultUnlockRequestedRef.current = true
      sessionUnlockedStableRef.current = false
      lockPollStreakRef.current = 0
      setLocked(true)
      void checkStatus()
    }
    window.addEventListener(STANDALONE_ONBOARDING_CHANGED_EVENT, onOnboardingChanged)
    window.addEventListener(STANDALONE_SOLO_WALLET_SETUP_REQUEST_EVENT, onSoloWalletSetup)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('morgendrot.apiBaseChanged', onApiBase)
      window.removeEventListener(DIRECT_IOTA_UI_CHANGED, onDirectIotaUi)
      window.removeEventListener(STANDALONE_HANDOFF_APPLIED_EVENT, onHandoffApplied)
      window.removeEventListener(STANDALONE_ONBOARDING_CHANGED_EVENT, onOnboardingChanged)
      window.removeEventListener(STANDALONE_SOLO_WALLET_SETUP_REQUEST_EVENT, onSoloWalletSetup)
    }
  }, [checkStatus, activeView?.type, backendReachable])

  const { directory: contactDirectory, refresh: refreshContactDirectory } = useContactDirectory()

  const dashboardTransferRecipientOptions = useMemo(() => {
    const fav = readContactFavorites()
    const byAddr = new Map<string, { address: string; label: string; favorite: boolean }>()
    const add = (address?: string, label?: string, favorite?: boolean) => {
      const a = (address || '').trim()
      if (!/^0x[a-fA-F0-9]{64}$/i.test(a)) return
      const key = a.toLowerCase()
      const prev = byAddr.get(key)
      const nextLabel = (label || '').trim() || prev?.label || `${a.slice(0, 10)}…`
      byAddr.set(key, {
        address: a,
        label: nextLabel,
        favorite: Boolean(favorite || prev?.favorite || fav.has(key)),
      })
    }
    for (const [addr, entry] of Object.entries(contactDirectory)) {
      add(addr, entry?.label, fav.has(addr.trim().toLowerCase()))
    }
    const conn = apiSnapshot?.connectedAddresses
    if (Array.isArray(conn)) {
      for (const a of conn) add(a)
    }
    return Array.from(byAddr.values()).sort((a, b) => {
      if (a.favorite !== b.favorite) return a.favorite ? -1 : 1
      return a.label.localeCompare(b.label, 'de')
    })
  }, [contactDirectory, apiSnapshot?.connectedAddresses])

  const dashboardTransferAddressSuggestions = useMemo(
    () => dashboardTransferRecipientOptions.map((o) => o.address),
    [dashboardTransferRecipientOptions]
  )

  const connectedAddressesForHandshake = useMemo(() => {
    const resolved = resolveConnectedAddresses({
      fromStatus: apiSnapshot?.connectedAddresses,
      preferCacheWhenEmpty: backendReachable === false,
    })
    return resolved.addresses.length ? resolved.addresses : EMPTY_CONNECTED_ADDRESSES
  }, [apiSnapshot?.connectedAddresses, backendReachable])

  const pendingHandshakeRefreshKey = `${connectedAddressesForHandshake.join('|')}|${locked ? 'locked' : 'open'}`

  const pendingHandshakes = useChatViewPendingHandshakes({
    enabled:
      !locked &&
      hasValidMyAddressForBalance &&
      (backendReachable !== false || hasCachedHandshakeOffers() || canFetchHandshakesViaDirectIota()),
    connectedAddresses: connectedAddressesForHandshake,
    refreshToken: pendingHandshakeRefreshKey,
    contactDirectory,
    vaultLocked: locked || apiSnapshot?.locked === true,
    basisUnreachable: backendReachable === false,
  })

  const pendingHandshakeCount =
    pendingHandshakes.offers.length + pendingHandshakes.outgoingOffers.length

  const offlineStatus = useOfflineStatus({
    apiSnapshot,
    backendReachable,
  })

  useEffect(() => {
    let hideTimer: ReturnType<typeof setTimeout> | null = null
    const PWA_BG_LOCK_MS = 45_000
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        if (hideTimer != null) {
          clearTimeout(hideTimer)
          hideTimer = null
        }
        return
      }
      if (document.visibilityState !== 'hidden') return
      if (!isPwaStandaloneDisplay()) return
      try {
        if (typeof window !== 'undefined' && window.localStorage.getItem('morgendrot.pwaBackgroundVaultLock') === '0') {
          return
        }
      } catch {
        /* ignore */
      }
      if (hideTimer != null) clearTimeout(hideTimer)
      hideTimer = setTimeout(() => {
        hideTimer = null
        void (async () => {
          const r = await vaultLockCommand()
          if (r.ok) await checkStatus()
        })()
      }, PWA_BG_LOCK_MS)
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      if (hideTimer != null) clearTimeout(hideTimer)
    }
  }, [checkStatus])

  const navigateTo = useCallback(
    (v: DashboardActiveView | null, opts?: { replace?: boolean; fromPop?: boolean }) => {
      setActiveView(v)
      persistDashboardActiveView(v)
      if (typeof window !== 'undefined' && !opts?.fromPop) {
        const state = {
          morgView: v,
          ...(v?.type === 'chat' ? { channel: 'private' as const } : {}),
        }
        try {
          if (opts?.replace) window.history.replaceState(state, '', window.location.href)
          else window.history.pushState(state, '', window.location.href)
        } catch {
          /* ignore */
        }
      }
      if (isCapacitorNativePlatform() && v?.type === 'chat') {
        forceReleaseNativeBodyLock()
        purgeOrphanRadixOverlays()
        releaseStuckModalPointerEvents({ force: true })
        scheduleReleaseStuckModalPointerEvents()
      }
    },
    []
  )

  const openSettingsView = useCallback(() => {
    navigateTo({ type: 'settings' })
  }, [navigateTo])

  const openSettingsCategory = useCallback((category: SettingsCategoryId) => {
    primeSettingsCategory(category)
    navigateTo({ type: 'settings' })
  }, [navigateTo])

  const openConfigView = useCallback(() => {
    navigateTo({ type: 'config' })
  }, [navigateTo])

  const openEinsatzleitungView = useCallback(() => {
    navigateTo({ type: 'einsatzleitung', variant: 'einsatzleitung-hub' })
  }, [navigateTo])

  /** Home-Kachel „IOTA“ → Wallet + Aktivität (nicht permanent auf dem Home). */
  const openIotaView = useCallback(() => {
    navigateTo({ type: 'iota' })
  }, [navigateTo])

  const openMessengerChatView = useCallback(() => {
    navigateTo({ type: 'chat', variant: 'private-chat' })
    // APK: Chat-Mount defaultet auf Posteingang; Event setzt Tab falls Chat schon offen.
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        try {
          window.dispatchEvent(new CustomEvent(OPEN_MESSENGER_INBOX_EVENT))
        } catch {
          /* ignore */
        }
      }, 0)
    }
  }, [navigateTo])

  useEffect(() => {
    const onOpenInbox = () => {
      navigateTo({ type: 'chat', variant: 'private-chat' })
    }
    window.addEventListener(OPEN_MESSENGER_INBOX_EVENT, onOpenInbox)
    return () => window.removeEventListener(OPEN_MESSENGER_INBOX_EVENT, onOpenInbox)
  }, [navigateTo])

  const openVaultView = useCallback(() => {
    primeSettingsCategory('security')
    navigateTo({ type: 'settings' })
  }, [navigateTo])

  const openBossModeView = useCallback(() => {
    navigateTo({ type: 'boss', variant: 'boss-signer' })
  }, [navigateTo])

  /** Immer zur Kachel-Startseite — eigener Button, nicht Browser-Zurück. */
  const goHome = useCallback(() => {
    navigateTo(null)
  }, [navigateTo])

  useEffect(() => {
    if (typeof window === 'undefined') return
    /** Start-Eintrag immer mit morgView markieren — sonst „Zurück“ nur 1× / hängt. */
    try {
      const cur = window.history.state as { morgView?: unknown } | null
      if (!cur || !('morgView' in cur)) {
        window.history.replaceState({ morgView: null }, '', window.location.href)
      }
    } catch {
      /* ignore */
    }
    const onPop = (e: PopStateEvent) => {
      const st = e.state as {
        morgView?: DashboardActiveView | null
        channel?: string
      } | null
      if (st && 'morgView' in st) {
        const v = st.morgView ?? null
        if (v) {
          const parsed = parseDashboardActiveView(JSON.stringify(v), options.restoreFeatures)
          navigateTo(parsed, { fromPop: true })
        } else {
          navigateTo(null, { fromPop: true })
        }
        if (typeof st.channel === 'string') {
          window.dispatchEvent(
            new CustomEvent('morgendrot:messenger-channel', { detail: st.channel })
          )
        }
        return
      }
      // Fremder History-Eintrag ohne morg-State → nicht die App leeren
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [navigateTo, options.restoreFeatures])

  /** `/?t=inbox-messages` → Chat (nach Unlock); Query weg, kein Loop. */
  useEffect(() => {
    if (locked || backendReachable !== true) return
    if (typeof window === 'undefined') return
    if (restoredDashboardViewRef.current) return
    const link = parseDashboardUrlDeeplink(window.location.search)
    if (!link) return
    restoredDashboardViewRef.current = true
    if (link === 'chat') {
      navigateTo({ type: 'chat', variant: 'private-chat' }, { replace: true })
      window.setTimeout(() => {
        try {
          window.dispatchEvent(new CustomEvent(OPEN_MESSENGER_INBOX_EVENT))
        } catch {
          /* ignore */
        }
      }, 0)
    }
    try {
      const next =
        window.location.pathname +
        stripDashboardUrlDeeplinkSearch(window.location.search) +
        window.location.hash
      window.history.replaceState(
        { morgView: { type: 'chat', variant: 'private-chat' }, channel: 'private' },
        '',
        next
      )
    } catch {
      /* ignore */
    }
  }, [locked, backendReachable, navigateTo])

  useEffect(() => {
    if (locked || backendReachable !== true) return
    if (restoredDashboardViewRef.current) return
    try {
      const raw = typeof window !== 'undefined' ? window.sessionStorage.getItem(DASHBOARD_ACTIVE_VIEW_SESSION_KEY) : null
      const parsed = parseDashboardActiveView(raw, options.restoreFeatures)
      if (parsed) {
        setActiveView(parsed)
        persistDashboardActiveView(parsed)
        restoredDashboardViewRef.current = true
        if (typeof window !== 'undefined') {
          try {
            /** Home darunter, aktuelle View oben — Vor/Zurück kennt beide. */
            window.history.replaceState({ morgView: null }, '', window.location.href)
            window.history.pushState({ morgView: parsed, channel: 'private' }, '', window.location.href)
          } catch {
            /* ignore */
          }
        }
      }
    } catch {
      /* ignore */
    }
  }, [locked, backendReachable, options.restoreFeatures])

  useEffect(() => {
    if (backendReachable !== true) return
    if (apiSnapshot?.backendRunning === false) return
    let cancelled = false
    void (async () => {
      const r = await tryApplyPendingInitialProfileFromStorage()
      if (cancelled) return
      if (r.ok && !r.skipped && r.message) {
        setInitialProfileBanner(r.message)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [backendReachable, apiSnapshot?.backendRunning])

  const handleUnlock = useCallback(async () => {
    primeAudioFromUserGesture()
    setUnlockError('')
    const signer = apiSnapshot?.signer
    const sdkLike = signer === 'sdk' || (signer == null && unlockMode === 'import')

    if (unlockMode === 'create') {
      if (!password.trim() || password !== passwordConfirm) {
        playUiTone('error')
        setUnlockError('Tresor-/Wallet-Passwort und Wiederholung müssen übereinstimmen.')
        return
      }
      if (signer === 'sdk') {
        const sa = signerImport.trim()
        const sb = signerImportConfirm.trim()
        if (!sa || normalizeSignerWords(sa) !== normalizeSignerWords(sb)) {
          setUnlockError('Mnemonic / Secret und Wiederholung müssen übereinstimmen.')
          return
        }
        if (!isPlausibleSdkImport(sa)) {
          setUnlockError(
            'Mnemonic: mindestens 12 Wörter — oder gültiges Bech32-/64-Hex-Secret (siehe Hilfe).'
          )
          return
        }
      }
    } else if (sdkLike && unlockMode === 'import') {
      if (!password.trim() || password !== passwordConfirm.trim()) {
        setUnlockError('Tresor-Passwort und Wiederholung müssen übereinstimmen.')
        return
      }
      if (password.length < 8) {
        setUnlockError('Passwort mindestens 8 Zeichen.')
        return
      }
      const t = signerImport.trim()
      if (!t || !isPlausibleSdkImport(t)) {
        setUnlockError(
          'Mnemonic / Secret erforderlich (mindestens 12 Wörter oder Bech32/Hex wie in der Hilfe).'
        )
        return
      }
    } else if (sdkLike && unlockMode === 'vault' && showSignerImportOpen) {
      const t = signerImport.trim()
      if (t && !isPlausibleSdkImport(t)) {
        setUnlockError(
          'Mnemonic / Secret scheint ungültig (mindestens 12 Wörter oder Bech32/Hex wie in der Hilfe).'
        )
        return
      }
    }

    let sdkExtra: string | undefined
    if (signer === 'sdk') {
      if (unlockMode === 'create' || unlockMode === 'import') {
        sdkExtra = signerImport.trim()
      } else {
        sdkExtra = showSignerImportOpen ? signerImport.trim() || undefined : undefined
      }
    } else if (signer == null && unlockMode === 'import') {
      sdkExtra = signerImport.trim()
    }

    const expectedAddr =
      (apiSnapshot?.myAddressFull || apiSnapshot?.myAddress || myAddress).trim() || undefined

    playUiTone('unlock')
    setUnlocking(true)
    if (isStandaloneMessengerWithoutBasis()) {
      const mnemonic = signerImport.trim()
      const vaultPassword = password.trim()
      let unlockResult: { ok: true; address: string } | { ok: false; error: string }
      standaloneUnlockInFlightRef.current = true
      if (hasPersistedDirectIotaSessionSigner() && !mnemonic) {
        const restored = await restoreDirectIotaSessionSignerFromEncryptedStorage({
          password: vaultPassword,
        })
        unlockResult = restored.ok
          ? { ok: true, address: restored.address }
          : { ok: false, error: restored.error }
      } else if (mnemonic) {
        if (
          (unlockMode === 'create' || unlockMode === 'import') &&
          (!vaultPassword || vaultPassword !== passwordConfirm.trim())
        ) {
          setUnlocking(false)
          standaloneUnlockInFlightRef.current = false
          setUnlockError(
            unlockMode === 'import'
              ? 'Import: Passwort und Wiederholung müssen übereinstimmen (min. 8 Zeichen).'
              : 'Neues Profil: Passwort und Wiederholung müssen übereinstimmen (min. 8 Zeichen).'
          )
          return
        }
        unlockResult = await activateStandaloneHelperWallet({
          mnemonic,
          password: vaultPassword.length >= 8 ? vaultPassword : undefined,
        })
      } else {
        setUnlocking(false)
        standaloneUnlockInFlightRef.current = false
        setUnlockError('Wallet-Schlüssel eingeben (Mnemonic, Bech32 oder 64 Hex).')
        return
      }
      setUnlocking(false)
      if (unlockResult.ok) {
        if (vaultPassword.length >= 8) {
          const secrets = await unlockLocalSecretVaults(vaultPassword)
          if (!secrets.ok) {
            console.warn('[vault] lokale Secret-Vaults:', secrets.errors.join('; '))
          }
        }
        vaultUnlockRequestedRef.current = false
        sessionUnlockedStableRef.current = true
        lockPollStreakRef.current = 0
        setPrivacySoftLocked(false)
        const prog = readOnboardingProgress()
        flushSync(() => {
          setPassword('')
          setPasswordConfirm('')
          setSignerImport('')
          setSignerImportConfirm('')
          setShowSignerImportOpen(false)
          setLocked(false)
        })
        forceReleaseNativeBodyLock()
        clearStuckRadixBodyLock()
        queueMicrotask(() => {
          window.dispatchEvent(new CustomEvent(STANDALONE_WALLET_UNLOCKED_EVENT))
        })
        window.setTimeout(() => {
          forceReleaseNativeBodyLock()
          clearStuckRadixBodyLock()
          if (!isNativeVaultOverlayOpen()) {
            releaseStuckModalPointerEvents({ force: true })
            scheduleReleaseStuckModalPointerEvents()
          }
          if (prog && !prog.completedSteps.includes('wallet')) {
            markOnboardingStepComplete('wallet')
          }
          notifyStandaloneWalletActivated()
          void checkStatus()
          standaloneUnlockInFlightRef.current = false
        }, 200)
      } else {
        setUnlockError(unlockResult.error)
        standaloneUnlockInFlightRef.current = false
      }
      return
    }

    const res = await unlockBackend(password, {
      sdkSignerImport: sdkExtra,
      createNew: unlockMode === 'create',
    })
    setUnlocking(false)
    if (res.ok) {
      const vaultPw = password
      if (vaultPw.trim().length >= 8) {
        const secrets = await unlockLocalSecretVaults(vaultPw)
        if (!secrets.ok) {
          console.warn('[vault] lokale Secret-Vaults:', secrets.errors.join('; '))
        }
      }
      /**
       * Seed im lokalen Tresor halten, sonst nach API-Restart / Speichern ohne Flag wieder Seed nötig.
       * Auch nach Passwort-only Unlock (Seed aus Datei → Session), wenn „Wallet-Seed merken“ an ist.
       */
      const persistSignerInVault =
        unlockMode === 'create' ||
        unlockMode === 'import' ||
        Boolean(sdkExtra?.trim()) ||
        (includeSdkMnemonicInBackup && signer === 'sdk')
      if (persistSignerInVault) {
        for (let i = 0; i < 12; i++) {
          await new Promise((r) => setTimeout(r, 250))
          const snap = await fetchStatus()
          if ('pollClockHint' in snap && snap.hasKeys === true) break
        }
        const save = await vaultSave(vaultPw, undefined, { includeIotaMnemonic: true })
        if (!save.ok) {
          setUnlocking(false)
          setUnlockError(
            `${save.error || save.message || 'Tresor konnte nicht gespeichert werden.'}\n\n` +
              'Profil-Sitzung kann trotzdem aktiv sein — später unter Einstellungen → Tresor lokal sichern (Signer-Import mit speichern).'
          )
          return
        }
      }
      await checkStatus()
      const vaultKeysLoaded = await ensureBackendVaultKeysInSession(vaultPw)
      if (vaultKeysLoaded) {
        setApiSnapshot((prev) => (prev ? { ...prev, hasKeys: true, locked: false } : prev))
      }
      const { mainnetSignerHint } = await syncMainnetKeysAfterBackendUnlock({
        vaultPassword: vaultPw,
        signerImport: sdkExtra,
        apiSigner: signer,
        expectedAddress: expectedAddr,
      })
      if (mainnetSignerHint && !getDirectIotaSessionSigner()) {
        setMainnetSignerHint(mainnetSignerHint)
        setUnlockError(mainnetSignerHint)
        vaultUnlockRequestedRef.current = true
        if (signer === 'sdk') {
          setShowSignerImportOpen(true)
        }
        await checkStatus()
        return
      }
      setMainnetSignerHint(mainnetSignerHint)
      vaultUnlockRequestedRef.current = false
      sessionUnlockedStableRef.current = true
      lockPollStreakRef.current = 0
      setPrivacySoftLocked(false)
      setPassword('')
      setPasswordConfirm('')
      setSignerImport('')
      setSignerImportConfirm('')
      setShowSignerImportOpen(false)
      setLocked(false)
      await checkStatus()
      if (vaultKeysLoaded) {
        setApiSnapshot((prev) => (prev ? { ...prev, hasKeys: true, locked: false } : prev))
      }
      for (let i = 0; i < 10; i++) {
        await new Promise((r) => setTimeout(r, 1500))
        const s = await fetchStatus()
        if (!('pollClockHint' in s)) continue
        if (s.connected) {
          setConnected(true)
          applyLockedFromStatusPoll(!!s.locked, s)
          break
        }
        if (s.locked) break
        setConnected(!!s.connected)
      }
    } else if (res.code === SIGNER_IMPORT_REQUIRED_CODE) {
      playUiTone('error')
      setUnlockMode('vault')
      setShowSignerImportOpen(true)
      setUnlockError(
        `${res.error || 'Wallet-Seed fehlt in der Tresor-Datei.'}\n\n` +
          'Häufige Ursache (jetzt behoben): „Lokal sichern“ ohne Seed-Flag hat den Seed früher aus der Datei gelöscht — trotz Haken beim Entsperren.\n\n' +
          '→ Einmal Seed unter „Bestehender Tresor → Seed ergänzen“ + Entsperren. Mit Haken „Wallet-Seed merken“ wird er wieder gespeichert; normales Sichern wischt ihn nicht mehr weg.'
      )
    } else if (VAULT_ALREADY_UNLOCKED_RE.test(res.error || '')) {
      const vaultPw = password
      if (vaultPw.trim().length >= 8) {
        const secrets = await unlockLocalSecretVaults(vaultPw)
        if (!secrets.ok) {
          console.warn('[vault] lokale Secret-Vaults:', secrets.errors.join('; '))
        }
      }
      const vaultKeysLoaded = await ensureBackendVaultKeysInSession(vaultPw)
      if (vaultKeysLoaded) {
        setApiSnapshot((prev) => (prev ? { ...prev, hasKeys: true, locked: false } : prev))
      }
      const { mainnetSignerHint: hint } = await syncMainnetKeysAfterBackendUnlock({
        vaultPassword: vaultPw,
        signerImport: sdkExtra,
        apiSigner: signer,
        expectedAddress: expectedAddr,
      })
      if (hint && !getDirectIotaSessionSigner()) {
        setMainnetSignerHint(hint)
        setUnlockError(hint)
        vaultUnlockRequestedRef.current = true
        if (signer === 'sdk') {
          setShowSignerImportOpen(true)
        }
        await checkStatus()
        return
      }
      setMainnetSignerHint(hint)
      vaultUnlockRequestedRef.current = false
      sessionUnlockedStableRef.current = true
      lockPollStreakRef.current = 0
      setPassword('')
      setPasswordConfirm('')
      setSignerImport('')
      setSignerImportConfirm('')
      setShowSignerImportOpen(false)
      setLocked(false)
      setUnlockError(hint ?? '')
      await checkStatus()
      if (vaultKeysLoaded) {
        setApiSnapshot((prev) => (prev ? { ...prev, hasKeys: true, locked: false } : prev))
      }
    } else {
      playUiTone('error')
      setUnlockError(res.error || 'Entsperren fehlgeschlagen')
    }
  }, [
    apiSnapshot?.signer,
    unlockMode,
    password,
    includeSdkMnemonicInBackup,
    passwordConfirm,
    signerImport,
    signerImportConfirm,
    showSignerImportOpen,
    applyLockedFromStatusPoll,
    checkStatus,
    myAddress,
  ])

  const handleSelectFeature = useCallback(
    (featureId: ProjectType, variant: ProjectVariant) => {
      const next: DashboardActiveView = { type: featureId, variant }
      navigateTo(next)
      if (featureId === 'chat' && typeof window !== 'undefined') {
        window.setTimeout(() => {
          try {
            window.dispatchEvent(new CustomEvent(OPEN_MESSENGER_INBOX_EVENT))
          } catch {
            /* ignore */
          }
        }, 0)
      }
    },
    [navigateTo]
  )

  const handleBack = useCallback(() => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      window.history.back()
      return
    }
    navigateTo(null)
  }, [navigateTo])

  /**
   * `stayInView: true` (Badge „Tresor sperren“): UI-Pause —
   * Scrim, Secrets bleiben im RAM, Weitersprechen nur nach Passwort-Check.
   * Ohne stayInView = Abmelden: RAM/API weg + Unlock-Dialog + Übersicht.
   */
  const lockSession = useCallback(async (opts?: { stayInView?: boolean }) => {
    const stayInView = opts?.stayInView === true
    vaultUnlockRequestedRef.current = false
    sessionUnlockedStableRef.current = false
    lockPollStreakRef.current = 0
    if (stayInView) {
      setPrivacySoftLocked(true)
      /** Kein Extra-CTA unten — direkt Weitersprechen-Dialog. */
      setSessionSignerSyncError('')
      setSessionSignerSyncOpen(true)
      window.dispatchEvent(new Event(DIRECT_IOTA_UI_CHANGED))
      return { ok: true as const }
    }
    if (isStandaloneMessengerWithoutBasis()) {
      clearDirectIotaSessionSignerOnLock()
      clearDirectChatEcdhKeyMaterial()
      await wipeLocalPassphraseStoresOnLock()
      setPrivacySoftLocked(false)
      setLocked(resolveStandaloneDeviceLocked())
      navigateTo(null)
      window.dispatchEvent(new Event(DIRECT_IOTA_UI_CHANGED))
      return { ok: true as const }
    }
    // Browser-Geheimnisse immer leeren — auch wenn Backend/Terminal schon weg ist
    // (sonst bleibt Badge „Tresor: bereit“ trotz Abmelden).
    clearDirectIotaSessionSignerOnLock()
    clearDirectChatEcdhKeyMaterial()
    await wipeLocalPassphraseStoresOnLock()
    setPrivacySoftLocked(false)
    setMainnetSignerHint(null)
    vaultUnlockRequestedRef.current = true
    setLocked(true)
    navigateTo(null)
    window.dispatchEvent(new Event(DIRECT_IOTA_UI_CHANGED))
    const r = await vaultLockCommand()
    if (r.ok) {
      await checkStatus()
    }
    return r
  }, [checkStatus, navigateTo])

  /**
   * Optional Idle-Hard-Lock (Einstellung, Default aus).
   * Kein Auto-Lock bei F5 — nur Abmelden / Sitzung beenden / Idle wenn gewählt.
   */
  useEffect(() => {
    if (typeof window === 'undefined') return
    let lastActivity = Date.now()
    let timer: ReturnType<typeof setInterval> | null = null
    const bump = () => {
      lastActivity = Date.now()
    }
    const tick = () => {
      const minutes = readVaultIdleLockMinutes()
      if (minutes <= 0) return
      if (locked || apiSnapshot?.locked === true) return
      if (Date.now() - lastActivity < minutes * 60_000) return
      lastActivity = Date.now()
      void lockSession()
    }
    const opts: AddEventListenerOptions = { passive: true }
    window.addEventListener('pointerdown', bump, opts)
    window.addEventListener('keydown', bump, opts)
    window.addEventListener('mousemove', bump, opts)
    timer = setInterval(tick, 15_000)
    return () => {
      window.removeEventListener('pointerdown', bump)
      window.removeEventListener('keydown', bump)
      window.removeEventListener('mousemove', bump)
      if (timer != null) clearInterval(timer)
    }
  }, [locked, apiSnapshot?.locked, lockSession])

  const requestVaultUnlock = useCallback((opts?: { navigateHome?: boolean }) => {
    vaultUnlockRequestedRef.current = true
    sessionUnlockedStableRef.current = false
    lockPollStreakRef.current = 0
    setUnlockError('')
    setLocked(true)
    if (opts?.navigateHome !== false) navigateTo(null)
  }, [navigateTo])

  /** Session-Signer nachladen — ohne Vollsperre wenn Backend-Tresor schon offen ist. */
  const requestMainnetSessionSignerSync = useCallback(() => {
    const backendLocked = apiSnapshot?.locked === true
    if (backendLocked) {
      requestVaultUnlock()
      return
    }
    setSessionSignerSyncError('')
    setSessionSignerSyncOpen(true)
  }, [apiSnapshot?.locked, requestVaultUnlock])

  const closeSessionSignerSync = useCallback(() => {
    setSessionSignerSyncOpen(false)
    setSessionSignerSyncError('')
    setSessionSignerSyncBusy(false)
  }, [])

  /** Nur vom Link im Passwort-Dialog — nicht von einem Klick auf die leere Fläche. */
  const openFullVaultFromSessionSigner = useCallback(() => {
    holdFullVaultRef.current = true
    setSessionSignerAllowFull(true)
    setUnlockMode('import')
    setShowSignerImportOpen(true)
    setSessionSignerSyncOpen(false)
    setSessionSignerSyncError('')
    setSessionSignerSyncBusy(false)
    setLocked(true)
  }, [])

  const handleSessionSignerSync = useCallback(async () => {
    const vaultPw = password.trim()
    if (!vaultPw) {
      setSessionSignerSyncError('Vault-Passwort eingeben.')
      return
    }
    setSessionSignerSyncBusy(true)
    setSessionSignerSyncError('')

    // Soft-Pause: Secrets sind noch im RAM — Passwort nur prüfen, nichts wipen.
    if (isPrivacySoftLocked()) {
      const sessionPw = getVaultPasswordSession()
      if (sessionPw && sessionPw.length >= 8) {
        if (vaultPw !== sessionPw) {
          setSessionSignerSyncBusy(false)
          setSessionSignerSyncError('Passwort falsch.')
          return
        }
        setVaultPasswordSession(vaultPw)
        setPrivacySoftLocked(false)
        setPassword('')
        setSessionSignerSyncBusy(false)
        closeSessionSignerSync()
        window.dispatchEvent(new Event(DIRECT_IOTA_UI_CHANGED))
        return
      }
      // Kein Session-PW: gegen Vault/Signer prüfen, ohne Secret-Vaults neu zu laden (würde RAM riskieren).
      const { mainnetSignerHint: softHint } = await syncMainnetKeysAfterBackendUnlock({
        vaultPassword: vaultPw,
        apiSigner: apiSnapshot?.signer,
        expectedAddress:
          (apiSnapshot?.myAddressFull || apiSnapshot?.myAddress || myAddress).trim() || undefined,
      })
      setSessionSignerSyncBusy(false)
      if (softHint) {
        setSessionSignerSyncError(softHint)
        return
      }
      setVaultPasswordSession(vaultPw)
      setPrivacySoftLocked(false)
      setPassword('')
      closeSessionSignerSync()
      window.dispatchEvent(new Event(DIRECT_IOTA_UI_CHANGED))
      return
    }

    const { mainnetSignerHint: hint } = await syncMainnetKeysAfterBackendUnlock({
      vaultPassword: vaultPw,
      apiSigner: apiSnapshot?.signer,
      expectedAddress:
        (apiSnapshot?.myAddressFull || apiSnapshot?.myAddress || myAddress).trim() || undefined,
    })
    setSessionSignerSyncBusy(false)
    if (hint) {
      setSessionSignerSyncError(hint)
      setMainnetSignerHint(hint)
      /**
       * Kein sofortiges setLocked(true): sonst Login-Dialog über dem Passwort-Dialog (F5-Wirrwarr).
       * Import nur anbieten, wenn Session-Sync klar fehlschlägt und User den Dialog schließt.
       */
      if (apiSnapshot?.signer === 'sdk' && /import|mnemonic|signer/i.test(hint)) {
        setShowSignerImportOpen(true)
        setUnlockMode('vault')
      }
      return
    }
    setMainnetSignerHint(null)
    const secrets = await unlockLocalSecretVaults(vaultPw)
    if (!secrets.passphraseOk) {
      setSessionSignerSyncBusy(false)
      setSessionSignerSyncError(
        secrets.errors.find((e) => e.startsWith('Chat-Passphrasen')) ||
          secrets.errors.join('\n') ||
          'Chat-Passphrasen-Vault konnte nicht geöffnet werden. Passwort prüfen.'
      )
      return
    }
    if (secrets.errors.length > 0) {
      console.warn('[vault] lokale Secret-Vaults (Teilfehler):', secrets.errors.join('; '))
    }
    setVaultPasswordSession(vaultPw)
    setPrivacySoftLocked(false)
    setPassword('')
    closeSessionSignerSync()
    /** API schon offen — kein zweiter Login-Dialog nach Session-Signer. */
    setLocked(false)
    sessionUnlockedStableRef.current = true
    vaultUnlockRequestedRef.current = false
    await checkStatus()
  }, [password, apiSnapshot?.signer, apiSnapshot?.myAddress, apiSnapshot?.myAddressFull, myAddress, closeSessionSignerSync, checkStatus])

  const requestStandaloneWalletUnlock = useCallback(() => {
    vaultUnlockRequestedRef.current = true
    const readiness = getStandaloneHelperReadiness()
    if (
      readiness.standaloneMode &&
      readiness.hasHandoff &&
      readiness.needsMnemonic &&
      isStandaloneEinsatzPath()
    ) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(HELPER_SEED_SETUP_REQUEST_EVENT))
      }
      return
    }
    flushSync(() => {
      if (isStandaloneSoloPath()) {
        setUnlockMode(hasPersistedDirectIotaSessionSigner() ? 'vault' : 'create')
        setShowSignerImportOpen(false)
      } else {
        setUnlockMode('import')
        setShowSignerImportOpen(true)
      }
      setUnlockError('')
      setLocked(true)
    })
  }, [])

  const chatVaultBannerActions: ChatViewVaultBannerActions = useMemo(
    () => ({
      onLockSession: async () => {
        /** Kein Extra-Confirm — Badge-Klick = Soft-Pause; Passwort-Dialog folgt beim Weitersprechen. */
        await lockSession({ stayInView: true })
      },
      onNavigateHomeWhenLocked: () => {
        // Soft-Pause: Passwort-Dialog (kein freies Weitersprechen).
        if (isPrivacySoftLocked()) {
          requestMainnetSessionSignerSync()
          return
        }
        if (isStandaloneMessengerWithoutBasis()) {
          requestStandaloneWalletUnlock()
          return
        }
        const backendLocked = apiSnapshot?.locked === true
        if (!backendLocked) {
          requestMainnetSessionSignerSync()
          return
        }
        requestVaultUnlock({ navigateHome: false })
      },
    }),
    [
      lockSession,
      requestStandaloneWalletUnlock,
      requestVaultUnlock,
      requestMainnetSessionSignerSync,
      apiSnapshot?.locked,
    ]
  )

  const openHelp = useCallback(async () => {
    setHelpOpen(true)
    setHelpLoading(true)
    const res = await fetchHelp()
    setHelpText(res.ok && res.helpText ? res.helpText : res.error || 'Keine Hilfe verfügbar.')
    setHelpLoading(false)
  }, [])

  const meshPathMode: MeshPathMode =
    backendReachable === false
      ? 'offline'
      : rpcProxyActive || process.env.NEXT_PUBLIC_PRIVACY_TOR === '1'
        ? 'tor'
        : 'internet'

  const signerKind = apiSnapshot?.signer
  const standaloneHelperUnlock =
    isStandaloneMessengerWithoutBasis() &&
    isStandaloneEinsatzPath() &&
    Boolean(readLocalHandoffAppliedSnapshot()) &&
    unlockMode === 'import'
  const suppressVaultUnlockForHelperSeed = shouldShowHelperSeedSetupDialog()
  const importMnemonicRequired =
    unlockMode === 'import' && (signerKind === 'sdk' || signerKind == null)
  const unlockButtonDisabled = isVaultUnlockButtonDisabled({
    unlocking,
    unlockMode,
    signerKind,
    password,
    passwordConfirm,
    signerImport,
    signerImportConfirm,
    showSignerImportOpen,
    standaloneWithoutBasis: isStandaloneMessengerWithoutBasis(),
    standaloneHelperUnlock,
  })


  const onUnlockModeChange = useCallback((m: DashboardUnlockMode) => {
    unlockModeUserChoseCreateRef.current = m === 'create'
    setUnlockMode(m)
    setUnlockError('')
    setPasswordConfirm('')
    if (m === 'vault') {
      setShowSignerImportOpen(false)
      setSignerImportConfirm('')
    } else if (m === 'import') {
      setShowSignerImportOpen(true)
      setSignerImportConfirm('')
    } else {
      setShowSignerImportOpen(false)
    }
  }, [])

  return {
    activeView,
    connected,
    networkInfo,
    locked,
    backendReachable,
    role,
    myAddress,
    apiSnapshot,
    initialProfileBanner,
    setInitialProfileBanner,
    firstStepsVisible,
    dismissFirstStepsBar,
    showAllTiles,
    setShowAllTilesPersist,
    rpcProxyActive,
    offlineStatus,
    pendingHandshakes,
    pendingHandshakeCount,
    contactDirectory,
    refreshContactDirectory,
    hasValidMyAddressForBalance,
    dashboardTransferAddressSuggestions,
    dashboardTransferRecipientOptions,
    meshPathMode,
    isBossRole,
    checkStatus,
    statusPollAttempted,
    openSettingsView,
    openSettingsCategory,
    openConfigView,
    openEinsatzleitungView,
    openIotaView,
    openMessengerChatView,
    openVaultView,
    openBossModeView,
    handleBack,
    goHome,
    handleSelectFeature,
    openHelp,
    requestStandaloneWalletUnlock,
    lockSession,
    requestVaultUnlock,
    requestMainnetSessionSignerSync,
    mainnetSignerHint,
    setMainnetSignerHint,
    sessionSignerSync: {
      open: sessionSignerSyncOpen,
      busy: sessionSignerSyncBusy,
      error: sessionSignerSyncError,
      close: closeSessionSignerSync,
      handleSync: handleSessionSignerSync,
      allowFullVault: sessionSignerAllowFull,
      openFullVault: openFullVaultFromSessionSigner,
    },
    helpOpen,
    setHelpOpen,
    helpText,
    helpLoading,
    chatVaultBannerActions,
    phonebookNavRequest,
    setPhonebookNavRequest,
    unlock: {
      unlockMode,
      onUnlockModeChange,
      signerKind,
      password,
      setPassword,
      passwordConfirm,
      setPasswordConfirm,
      signerImport,
      setSignerImport,
      signerImportConfirm,
      setSignerImportConfirm,
      showSignerImportOpen,
      setShowSignerImportOpen,
      includeSdkMnemonicInBackup,
      setIncludeSdkMnemonicInBackup,
      unlockError,
      unlocking,
      unlockButtonDisabled,
      importMnemonicRequired,
      standaloneHelperUnlock,
      suppressVaultUnlockForHelperSeed,
      handleUnlock,
    },
  }
}
