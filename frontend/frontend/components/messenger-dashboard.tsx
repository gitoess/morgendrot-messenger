'use client'

import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { flushSync } from 'react-dom'
import { scheduleReleaseStuckModalPointerEvents, clearStuckRadixBodyLock } from '@/frontend/lib/release-modal-pointer-events'
import { forceReleaseNativeBodyLock } from '@/frontend/components/native-modal-shell'
import Link from 'next/link'
import {
  Crown,
  ArrowRight,
  Wallet,
  Wifi,
  WifiOff,
  Settings,
  ChevronLeft,
  BookOpen,
  Lock,
  LogOut,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import dynamic from 'next/dynamic'
import type { ProjectType } from '@/frontend/lib/types'
import { ChatView } from './views/chat-view'
import type { ComponentProps } from 'react'
import { isCapacitorNativePlatform } from '@/frontend/lib/capacitor-platform'
const LazyChatView = dynamic(
  () => import('./views/chat-view').then((m) => m.ChatView),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-muted-foreground" role="status">
        Nachrichten werden geladen…
      </div>
    ),
  }
)

type MessengerChatViewProps = ComponentProps<typeof ChatView>

function MessengerChatView(props: MessengerChatViewProps) {
  if (isCapacitorNativePlatform()) return <ChatView {...props} />
  return <LazyChatView {...props} />
}
import { LazyBossView, LazyConfigView } from '@/frontend/components/lazy/messenger-scope-b'
import { EinsatzleitungView } from './views/einsatzleitung-view'
import { SettingsView } from './views/settings-view'
import { DashboardMessengerBossHeader } from '@/frontend/components/dashboard-messenger-boss-header'
import { DashboardHeaderAddress } from '@/frontend/components/dashboard-header-address'
import { TresorSessionBadge } from '@/frontend/components/chat-view-chat-header'
import { DashboardMessengerBossHome } from '@/frontend/components/dashboard-messenger-boss-home'
import { DashboardSharedDialogs } from '@/frontend/components/dashboard-shared-dialogs'
import { VaultFailClosedSurface } from '@/frontend/components/vault-fail-closed-surface'
import {
  shouldApplyVaultFailClosedOverlay,
  shouldSuppressFullVaultForSessionSigner,
} from '@/frontend/lib/vault-fail-closed'
import {
  isPrivacySoftLocked,
  PRIVACY_SOFT_LOCK_CHANGED_EVENT,
} from '@/frontend/lib/privacy-soft-lock'
import {
  hasVaultPasswordSession,
  VAULT_PASSWORD_SESSION_CHANGED,
} from '@/frontend/lib/vault-password-session'
import {
  IOTA_MESSENGER_UI,
  isIotaMessengerProduct,
  PRODUCT_DISPLAY_NAME,
} from '@/frontend/lib/product-identity'
import { messengerFeatures, featureTitle } from '@/frontend/components/dashboard-features-messenger'
import { useMessengerFeatures } from '@/frontend/hooks/use-messenger-features'
import { DashboardMyAddressPicker } from '@/frontend/components/dashboard-my-address-picker'
import { getDirectChainFieldIdsFromLs } from '@/frontend/lib/direct-iota-chain-context'
import { getDirectIotaSessionSignerAddress } from '@/frontend/lib/direct-iota-mnemonic-session'
import { DashboardIotaHubView } from '@/frontend/components/dashboard-iota-hub-view'
import { MeshStatus } from './mesh-status'
import { DeploymentProfileBackdrop } from '@/frontend/components/deployment-profile-backdrop'
import {
  filterFeaturesByMessengerWorkspaceTileSet,
} from '@/frontend/lib/dashboard-workspace-tile-visibility'
import type { DashboardFeature } from '@/frontend/components/dashboard-features-messenger'
import { canAccessEinsatzleitung } from '@/frontend/lib/messenger-role-capabilities'
import { HelperSeedSetupDialog } from '@/frontend/components/helper-seed-setup-dialog'
import { StandaloneHandoffActivateCard } from '@/frontend/components/standalone-handoff-activate-card'
import { StandaloneFirstStartCard } from '@/frontend/components/standalone-first-start-card'
import { StandaloneSoloWizardCard } from '@/frontend/components/standalone-solo-wizard-card'
import { DashboardSosEmergencyButton } from '@/frontend/components/dashboard-sos-emergency-button'
import { OnboardingResumeCard } from '@/frontend/components/onboarding/onboarding-resume-card'
import { OnboardingWizardHost } from '@/frontend/components/onboarding/onboarding-wizard-host'
import { drainTeamSyncOfflineQueue } from '@/frontend/lib/team-sync-wire'
import {
  clearOnboardingDismissed,
  prepareOnboardingWizardOpen,
  resolveMessengerSetupOnboardingPath,
  shouldOfferMessengerSetupFromVault,
} from '@/frontend/lib/onboarding-progress-store'
import { isBrowserSessionSignerReady } from '@/frontend/lib/messenger-session-keys-ready'
import {
  bossWizardVaultContextHint,
  enrichBossWizardApiSnapshot,
} from '@/frontend/lib/onboarding-boss-runtime'
import { useAppTranslation } from '@/frontend/lib/i18n/hooks'
import {
  getStandaloneHelperReadiness,
  HELPER_SEED_SETUP_REQUEST_EVENT,
  maybeRequestHelperSeedSetup,
  STANDALONE_WALLET_UNLOCKED_EVENT,
} from '@/frontend/lib/handoff-standalone-ready'
import { writeShowAllTilesPref } from '@/frontend/lib/dashboard-prefs'
import { useDashboardSession } from '@/frontend/hooks/use-dashboard-session'
import { CapacitorForegroundSyncBootstrap } from '@/frontend/components/capacitor-foreground-sync-bootstrap'
import { CapacitorStandaloneBootstrap } from '@/frontend/components/capacitor-standalone-bootstrap'
import { InstallQrLandingBootstrap } from '@/frontend/components/install-qr-landing-bootstrap'
import { MessengerDashboardOfflineHint } from '@/frontend/components/messenger-dashboard-offline-hint'
import { isStandaloneMessengerWithoutBasis } from '@/frontend/lib/dashboard-basis-offline-hint'
import { isStandaloneSoloPath } from '@/frontend/lib/standalone-onboarding'

/** Morgendrot Messenger — schlanke Einsatz-App (eigenes Build). */
export function MessengerDashboard() {
  const [hoveredFeature, setHoveredFeature] = useState<ProjectType | null>(null)
  const messengerFeaturesI18n = useMessengerFeatures()
  const s = useDashboardSession({ restoreFeatures: messengerFeatures })

  return (
    <>
      <InstallQrLandingBootstrap />
      <CapacitorStandaloneBootstrap />
      <CapacitorForegroundSyncBootstrap />
      <MessengerDashboardBody
        hoveredFeature={hoveredFeature}
        setHoveredFeature={setHoveredFeature}
        s={s}
        messengerFeaturesI18n={messengerFeaturesI18n}
        visibleFeatures={filterFeaturesByMessengerWorkspaceTileSet(messengerFeaturesI18n, {
          workspaceTileSet: 'messenger',
          liteMessengerFromApi: true,
          isBossRole: s.isBossRole,
          role: s.role,
        })}
      />
    </>
  )
}

function MessengerDashboardBody({
  hoveredFeature,
  setHoveredFeature,
  s,
  messengerFeaturesI18n,
  visibleFeatures,
}: {
  hoveredFeature: ProjectType | null
  setHoveredFeature: (v: ProjectType | null) => void
  s: ReturnType<typeof useDashboardSession>
  messengerFeaturesI18n: ReturnType<typeof useMessengerFeatures>
  visibleFeatures: DashboardFeature[]
}) {
  const [helperSeedSetupOpen, setHelperSeedSetupOpen] = useState(false)
  const [onboardingWizardOpen, setOnboardingWizardOpen] = useState(false)
  const [vaultOverWizard, setVaultOverWizard] = useState(false)
  const [privacySoftLocked, setPrivacySoftLockedState] = useState(() => isPrivacySoftLocked())
  const [vaultPwSession, setVaultPwSession] = useState(() => hasVaultPasswordSession())
  const vaultFromWizardFlowRef = useRef(false)

  useEffect(() => {
    const sync = () => setPrivacySoftLockedState(isPrivacySoftLocked())
    sync()
    window.addEventListener(PRIVACY_SOFT_LOCK_CHANGED_EVENT, sync)
    return () => window.removeEventListener(PRIVACY_SOFT_LOCK_CHANGED_EVENT, sync)
  }, [])

  useEffect(() => {
    const sync = () => setVaultPwSession(hasVaultPasswordSession())
    sync()
    window.addEventListener(VAULT_PASSWORD_SESSION_CHANGED, sync)
    return () => window.removeEventListener(VAULT_PASSWORD_SESSION_CHANGED, sync)
  }, [])
  const liteMessengerFromApi = true
  const effectiveRole = s.role || s.apiSnapshot?.role
  const isEinsatzLeadHome =
    !isIotaMessengerProduct() &&
    !IOTA_MESSENGER_UI.hideEinsatzleitung &&
    canAccessEinsatzleitung(effectiveRole)
  /** Boss ohne Helfer / IOTA-Edition: Peer-Wizard, nicht Einsatzleitung. */
  const peerMessengerOnly =
    isIotaMessengerProduct() || IOTA_MESSENGER_UI.hideEinsatzleitung
  const offerMessengerSetupInVault = shouldOfferMessengerSetupFromVault(effectiveRole, {
    peerMessengerOnly,
  })
  const { t } = useAppTranslation('dashboard')
  const { t: tc } = useAppTranslation('common')
  const { t: tv } = useAppTranslation('vault')

  const onLockSession = async () => {
    // Abmelden = immer volles Sperren (Login-Dialog). Weich nur über das Tresor-Badge im Chat.
    if (!window.confirm(t('lock.confirmFull'))) return
    const r = await s.lockSession()
    if (r.ok === false) {
      window.alert(r.error || r.message || 'Abmelden fehlgeschlagen.')
    }
  }

  /** Status + Posteingang (Header „Aktualisieren“; Chat mit suppressAppChrome). */
  const onRefreshStatusAndInbox = useCallback(async () => {
    await s.checkStatus()
    const { requestMessengerInboxForceRefresh } = await import(
      '@/frontend/lib/messenger-inbox-force-refresh'
    )
    requestMessengerInboxForceRefresh()
  }, [s.checkStatus])

  const vaultSessionLocked = !!(s.locked || s.apiSnapshot?.locked)
  const browserSignerReady = isBrowserSessionSignerReady(s.locked)
  /** Keys da, Browser-PW-Sitzung weg → Badge „gesperrt“ muss Scrim+PW erzwingen. */
  const browserVaultPasswordMissing =
    browserSignerReady && !vaultSessionLocked && !vaultPwSession
  const applyVaultFailClosed = shouldApplyVaultFailClosedOverlay({
    vaultSessionLocked,
    privacySoftLocked,
    browserVaultPasswordMissing,
    suppressForHelperSeed: s.unlock.suppressVaultUnlockForHelperSeed,
    suppressForOnboardingWizard: !vaultOverWizard && onboardingWizardOpen,
  })
  const softUiPauseOnly = privacySoftLocked && !vaultSessionLocked && !browserVaultPasswordMissing
  const vaultKeysReady = browserSignerReady
  const standaloneApkWithoutBasis = isStandaloneMessengerWithoutBasis()
  const standaloneWalletActive = standaloneApkWithoutBasis && !vaultSessionLocked && vaultKeysReady
  /** Solo/APK ohne Basis: trotzdem Tresor-Badge (Unlock/weich) — nicht nur bei Node-API. */
  const showHomeVaultBadge =
    s.backendReachable === true || standaloneApkWithoutBasis || isStandaloneSoloPath()
  /**
   * Header-Adresse = Backend `MY_ADDRESS` (gleicher Dev-Server → gleiche Adresse in allen Tabs).
   * Mit `localStorage morgendrot.dualWalletDev=1` + Session-Signer: Tab-Wallet anzeigen.
   */
  const headerMyAddressFull = useMemo(() => {
    if (typeof window !== 'undefined') {
      try {
        if (window.localStorage.getItem('morgendrot.dualWalletDev') === '1') {
          const browser = (getDirectIotaSessionSignerAddress()?.trim() || '').trim()
          if (/^0x[a-fA-F0-9]{64}$/i.test(browser)) return browser
        }
      } catch {
        /* ignore */
      }
    }
    const fromSnap = (s.apiSnapshot?.myAddressFull || '').trim()
    if (/^0x[a-fA-F0-9]{64}$/i.test(fromSnap)) return fromSnap
    if (typeof window === 'undefined') return fromSnap || null
    const fromLs = (getDirectChainFieldIdsFromLs().senderAddress || '').trim()
    return /^0x[a-fA-F0-9]{64}$/i.test(fromLs) ? fromLs : fromSnap || null
  }, [s.apiSnapshot?.myAddressFull])
  const backendVaultUnlocked =
    s.apiSnapshot?.hasKeys === true && s.apiSnapshot?.locked !== true

  const promptBrowserWalletUnlock = useCallback(() => {
    if (backendVaultUnlocked && !isBrowserSessionSignerReady(false)) {
      s.requestMainnetSessionSignerSync()
      return
    }
    s.requestVaultUnlock()
  }, [backendVaultUnlocked, s.requestMainnetSessionSignerSync, s.requestVaultUnlock])

  const openVaultFromUi = useCallback(() => {
    flushSync(() => {
      setVaultOverWizard(false)
      setOnboardingWizardOpen(false)
    })
    clearOnboardingDismissed()
    promptBrowserWalletUnlock()
  }, [promptBrowserWalletUnlock])

  const requestFailClosedUnlock = useCallback(() => {
    if (softUiPauseOnly) {
      s.requestMainnetSessionSignerSync()
      return
    }
    openVaultFromUi()
  }, [softUiPauseOnly, s.requestMainnetSessionSignerSync, openVaultFromUi])

  const returnToWizardFromVault = useCallback(() => {
    vaultFromWizardFlowRef.current = true
    setVaultOverWizard(false)
    clearOnboardingDismissed()
    s.sessionSignerSync.close()
    scheduleReleaseStuckModalPointerEvents()
    setOnboardingWizardOpen(true)
  }, [s.sessionSignerSync.close])

  const handleWizardActivateWallet = useCallback(() => {
    vaultFromWizardFlowRef.current = true
    flushSync(() => {
      setOnboardingWizardOpen(false)
      setVaultOverWizard(true)
    })
    scheduleReleaseStuckModalPointerEvents()
    if (backendVaultUnlocked && !isBrowserSessionSignerReady(s.locked)) {
      s.requestMainnetSessionSignerSync()
      return
    }
    s.requestVaultUnlock({ navigateHome: false })
  }, [backendVaultUnlocked, s.locked, s.requestMainnetSessionSignerSync, s.requestVaultUnlock])

  const openMessengerSetupFromVault = useCallback(() => {
    const path = resolveMessengerSetupOnboardingPath(effectiveRole, { peerMessengerOnly })
    if (!path) return
    setVaultOverWizard(false)
    prepareOnboardingWizardOpen(path)
    setOnboardingWizardOpen(true)
  }, [effectiveRole, peerMessengerOnly])

  const vaultSetupPath = resolveMessengerSetupOnboardingPath(effectiveRole, { peerMessengerOnly })
  const messengerSetupVaultLabel =
    vaultSetupPath === 'boss' ? tv('messengerSetup.linkBoss') : tv('messengerSetup.link')
  const messengerSetupVaultHint =
    vaultSetupPath === 'boss' ? tv('messengerSetup.hintBoss') : tv('messengerSetup.hint')

  const wizardApiSnapshot = useMemo(
    () => enrichBossWizardApiSnapshot(s.apiSnapshot, s.myAddress),
    [s.apiSnapshot, s.myAddress]
  )
  const wizardVaultContextHint = useMemo(
    () => (vaultOverWizard ? bossWizardVaultContextHint(s.apiSnapshot) : undefined),
    [s.apiSnapshot, vaultOverWizard]
  )

  const handleWizardOpenChange = useCallback((open: boolean) => {
    setOnboardingWizardOpen(open)
    if (!open) {
      setVaultOverWizard(false)
      scheduleReleaseStuckModalPointerEvents()
    }
  }, [])

  const homeVaultActions = useMemo(
    () => ({
      ...s.chatVaultBannerActions,
      onNavigateHomeWhenLocked: () => {
        /** Soft-Pause: nur Passwort-Dialog — nicht den großen Unlock/Wizard-Stack. */
        if (isPrivacySoftLocked()) {
          s.requestMainnetSessionSignerSync()
          return
        }
        openVaultFromUi()
      },
    }),
    [openVaultFromUi, s.chatVaultBannerActions, s.requestMainnetSessionSignerSync]
  )

  useEffect(() => {
    if (!liteMessengerFromApi) return
    if (browserSignerReady) setVaultOverWizard(false)
  }, [liteMessengerFromApi, vaultOverWizard, browserSignerReady])

  useEffect(() => {
    const onWalletUnlocked = () => {
      forceReleaseNativeBodyLock()
      clearStuckRadixBodyLock()
      scheduleReleaseStuckModalPointerEvents()
      const resumeWizard = vaultFromWizardFlowRef.current && !isCapacitorNativePlatform()
      vaultFromWizardFlowRef.current = false
      setVaultOverWizard(false)
      if (resumeWizard) {
        queueMicrotask(() => setOnboardingWizardOpen(true))
      } else {
        setOnboardingWizardOpen(false)
      }
    }
    window.addEventListener(STANDALONE_WALLET_UNLOCKED_EVENT, onWalletUnlocked)
    return () => window.removeEventListener(STANDALONE_WALLET_UNLOCKED_EVENT, onWalletUnlocked)
  }, [])

  const prevVaultOverWizardRef = useRef(false)
  useEffect(() => {
    if (prevVaultOverWizardRef.current && !vaultOverWizard && onboardingWizardOpen) {
      void s.checkStatus()
    }
    prevVaultOverWizardRef.current = vaultOverWizard
  }, [vaultOverWizard, onboardingWizardOpen, s.checkStatus])

  useEffect(() => {
    if (!liteMessengerFromApi) return
    const r = (s.role || '').trim().toLowerCase()
    if (r !== 'arbeiter' && r !== 'lock') return
    if (s.showAllTiles) return
    s.setShowAllTilesPersist(true)
    writeShowAllTilesPref(true)
  }, [liteMessengerFromApi, s.role, s.showAllTiles, s.setShowAllTilesPersist])

  useEffect(() => {
    const onSeedSetup = () => {
      if (getStandaloneHelperReadiness().needsMnemonic) setHelperSeedSetupOpen(true)
    }
    window.addEventListener(HELPER_SEED_SETUP_REQUEST_EVENT, onSeedSetup)
    const boot = window.setTimeout(() => maybeRequestHelperSeedSetup(), 400)
    return () => {
      window.removeEventListener(HELPER_SEED_SETUP_REQUEST_EVENT, onSeedSetup)
      window.clearTimeout(boot)
    }
  }, [])

  useEffect(() => {
    if (!s.backendReachable) return
    const role = (s.role || '').trim().toLowerCase()
    if (role !== 'boss') return
    void drainTeamSyncOfflineQueue()
  }, [s.backendReachable, s.role])

  return (
    <>
      <DashboardSharedDialogs
        locked={s.locked}
        vaultUnlockUiReady={s.statusPollAttempted}
        preferSessionSignerSyncOnly={shouldSuppressFullVaultForSessionSigner({
          statusPollAttempted: s.statusPollAttempted,
          backendVaultUnlocked,
          browserSignerReady,
          userAskedForFullUnlock: s.sessionSignerSync.allowFullVault,
        })}
        suppressVaultUnlockForHelperSeed={s.unlock.suppressVaultUnlockForHelperSeed}
        suppressVaultUnlockForOnboardingWizard={!vaultOverWizard && onboardingWizardOpen}
        showMessengerSetupInVault={offerMessengerSetupInVault}
        onOpenMessengerSetupFromVault={openMessengerSetupFromVault}
        messengerSetupVaultLabel={messengerSetupVaultLabel}
        messengerSetupVaultHint={messengerSetupVaultHint}
        vaultOpenedFromWizard={vaultOverWizard}
        onBackToWizardFromVault={returnToWizardFromVault}
        backToWizardVaultLabel={tv('backToWizard.link')}
        backToWizardVaultHint={tv('backToWizard.hint')}
        vaultContextHint={wizardVaultContextHint}
        helpOpen={s.helpOpen}
        onHelpOpenChange={s.setHelpOpen}
        helpLoading={s.helpLoading}
        helpText={s.helpText}
        sessionSignerSync={{
          open: s.sessionSignerSync.open,
          busy: s.sessionSignerSync.busy,
          error: s.sessionSignerSync.error,
          password: s.unlock.password,
          onPasswordChange: s.unlock.setPassword,
          onClose: vaultOverWizard ? returnToWizardFromVault : s.sessionSignerSync.close,
          onSync: s.sessionSignerSync.handleSync,
          onOpenFullVault: s.sessionSignerSync.openFullVault,
          softResume: softUiPauseOnly,
        }}
        unlock={{ ...s.unlock, apiSnapshot: s.apiSnapshot }}
      />
      <HelperSeedSetupDialog
        open={helperSeedSetupOpen}
        onOpenChange={setHelperSeedSetupOpen}
        onActivated={() => {
          setHelperSeedSetupOpen(false)
          void s.checkStatus()
        }}
      />
      <OnboardingWizardHost
        open={onboardingWizardOpen}
        onOpenChange={handleWizardOpenChange}
        apiSnapshot={wizardApiSnapshot}
        backendOnline={s.apiSnapshot?.backendOnline === true || s.apiSnapshot?.backendRunning === true}
        sessionLocked={s.locked}
        contactDirectory={s.contactDirectory}
        fallbackMyAddress={s.myAddress}
        onActivateWallet={handleWizardActivateWallet}
        onOpenHandoffImport={() => s.openSettingsCategory('general')}
        onReloadStatus={() => void s.checkStatus()}
      />
      {s.activeView ? (
      <VaultFailClosedSurface
        active={
          applyVaultFailClosed &&
          !(softUiPauseOnly && s.sessionSignerSync.open)
        }
        onRequestUnlock={requestFailClosedUnlock}
        unlockCta={!softUiPauseOnly}
        lockedHint={
          softUiPauseOnly
            ? 'Tresor pausiert — Badge tippen oder Passwort-Dialog.'
            : browserVaultPasswordMissing
              ? 'Tresor gesperrt — Passwort eingeben.'
              : undefined
        }
        lockedDetail={softUiPauseOnly ? null : undefined}
        className={cn(
          'bg-background',
          isCapacitorNativePlatform() && s.activeView.type === 'chat'
            ? 'flex h-[100dvh] max-h-[100dvh] flex-col overflow-hidden'
            : isCapacitorNativePlatform()
              ? // html.capacitor-native body = overflow:hidden → Home/Settings brauchen eigenen Scroll.
                'h-[100dvh] max-h-[100dvh] overflow-y-auto overscroll-y-contain'
              : 'min-h-screen'
        )}
      >
        {isEinsatzLeadHome ? (
          <DashboardMessengerBossHeader
            role={s.role}
            myAddressFull={s.apiSnapshot?.myAddressFull}
            onOpenSettings={s.openSettingsView}
            onLockSession={!s.locked ? onLockSession : undefined}
            vaultBannerActions={showHomeVaultBadge ? homeVaultActions : undefined}
            sessionLocked={vaultSessionLocked}
            hasKeys={browserSignerReady}
            onRefreshStatus={onRefreshStatusAndInbox}
            subNav={{
              viewTitle:
                s.activeView.type === 'settings'
                  ? t('views.settings')
                  : s.activeView.type === 'config'
                    ? t('views.config')
                    : s.activeView.type === 'iota'
                      ? t('views.iota', { defaultValue: 'IOTA Wallet' })
                      : s.activeView.type === 'einsatzleitung'
                        ? t('views.einsatzleitung')
                        : featureTitle(s.activeView.type, messengerFeaturesI18n) ?? t('nav.messages'),
              onBack: s.handleBack,
              onGoHome: s.goHome,
              // Aktueller Ort nicht als Titel — Gegenstücke; Settings: Titel + Sprünge.
              peerSwitches:
                s.activeView.type === 'chat'
                  ? [
                      { label: t('nav.iota'), onClick: s.openIotaView },
                      ...(isEinsatzLeadHome
                        ? [{ label: t('nav.einsatzleitung'), onClick: s.openEinsatzleitungView }]
                        : []),
                    ]
                  : s.activeView.type === 'iota'
                    ? [
                        { label: t('nav.messages'), onClick: s.openMessengerChatView },
                        ...(isEinsatzLeadHome
                          ? [{ label: t('nav.einsatzleitung'), onClick: s.openEinsatzleitungView }]
                          : []),
                      ]
                    : s.activeView.type === 'einsatzleitung'
                      ? [
                          { label: t('nav.messages'), onClick: s.openMessengerChatView },
                          { label: t('nav.iota'), onClick: s.openIotaView },
                        ]
                      : s.activeView.type === 'settings' || s.activeView.type === 'config'
                        ? [
                            { label: t('nav.messages'), onClick: s.openMessengerChatView },
                            { label: t('nav.iota'), onClick: s.openIotaView },
                            ...(isEinsatzLeadHome
                              ? [{ label: t('nav.einsatzleitung'), onClick: s.openEinsatzleitungView }]
                              : []),
                          ]
                        : [],
            }}
          />
        ) : !(isCapacitorNativePlatform() && s.activeView.type === 'chat') ? (
          <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur">
            <div className="flex h-14 items-center gap-3 px-4">
              <button
                type="button"
                onClick={s.handleBack}
                className="flex items-center gap-2 text-muted-foreground transition-colors hover:text-foreground"
                title={t('nav.back')}
              >
                <ChevronLeft className="h-5 w-5" />
                <span className="text-sm font-medium">{t('nav.back')}</span>
              </button>
              <button
                type="button"
                onClick={s.goHome}
                className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
                title={t('nav.home')}
              >
                {t('nav.home')}
              </button>
              <div className="h-4 w-px bg-border" />
              <span className="text-sm font-semibold text-foreground">
                {s.activeView.type === 'settings'
                  ? t('views.settings')
                  : s.activeView.type === 'config'
                    ? t('views.config')
                    : s.activeView.type === 'iota'
                      ? t('views.iota', { defaultValue: 'IOTA Wallet' })
                      : s.activeView.type === 'einsatzleitung'
                        ? t('views.einsatzleitung')
                        : featureTitle(s.activeView.type, messengerFeaturesI18n)}
              </span>
              <div className="ml-auto flex shrink-0 items-center gap-2">
                {showHomeVaultBadge ? (
                  <TresorSessionBadge
                    sessionLocked={vaultSessionLocked}
                    hasKeys={browserSignerReady}
                    actions={homeVaultActions}
                  />
                ) : null}
                <button
                  type="button"
                  onClick={() => void s.checkStatus()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-foreground/25 bg-foreground px-2.5 py-1.5 text-xs font-bold text-background shadow-sm transition-colors hover:bg-foreground/90"
                  title="Status neu laden"
                  aria-label="Aktualisieren"
                >
                  Aktualisieren
                </button>
              </div>
            </div>
          </header>
        ) : null}

        {/* View Content */}
        <main
          className={cn(
            'mx-auto max-w-5xl',
            isCapacitorNativePlatform() && s.activeView.type === 'chat'
              ? 'flex min-h-0 flex-1 flex-col overflow-hidden p-0'
              : 'p-4'
          )}
        >
          {s.initialProfileBanner ? (
            <div
              className="mb-4 flex items-start justify-between gap-3 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100"
              role="status"
            >
              <span>{s.initialProfileBanner}</span>
              <button
                type="button"
                className="shrink-0 rounded px-2 py-0.5 text-emerald-300/90 hover:bg-emerald-500/20 hover:text-emerald-50"
                onClick={() => s.setInitialProfileBanner(null)}
                aria-label={tc('actions.close')}
              >
                ×
              </button>
            </div>
          ) : null}
          {s.mainnetSignerHint ? (
            <div
              className="mb-4 flex items-start justify-between gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-950 dark:text-amber-100"
              role="status"
            >
              <span>{s.mainnetSignerHint}</span>
              <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
                <button
                  type="button"
                  className="rounded px-2 py-1 text-xs font-medium text-amber-900 underline hover:no-underline dark:text-amber-100"
                  onClick={() => s.requestMainnetSessionSignerSync()}
                >
                  Signer laden
                </button>
                <button
                  type="button"
                  className="rounded px-2 py-0.5 text-amber-800/80 hover:bg-amber-500/20 dark:text-amber-200/80"
                  onClick={() => s.setMainnetSignerHint(null)}
                  aria-label={tc('actions.close')}
                >
                  ×
                </button>
              </div>
            </div>
          ) : null}
          {s.activeView.type === 'settings' && (
            <SettingsView
              onOpenConfig={s.openConfigView}
              showAllTiles={s.showAllTiles}
              onShowAllTilesChange={s.setShowAllTilesPersist}
              canToggleFullTiles={s.role === 'arbeiter' || s.role === 'lock'}
              slimMessengerEinsatz={isEinsatzLeadHome}
              vaultLocked={vaultSessionLocked}
              onRequestVaultUnlock={s.requestMainnetSessionSignerSync}
            />
          )}
          {s.activeView.type === 'config' && <LazyConfigView messengerMode />}
          {s.activeView.type === 'chat' && s.activeView.variant && (
            <MessengerChatView
              variant={s.activeView.variant as 'private-chat' | 'pinnwand'}
              role={s.role}
              myAddress={s.myAddress}
              vaultBannerActions={s.chatVaultBannerActions}
              pendingHandshakes={s.pendingHandshakes}
              suppressAppChrome={isEinsatzLeadHome}
              phonebookNavRequest={s.phonebookNavRequest}
              onOpenSettings={s.openSettingsView}
            />
          )}
          {s.activeView.type === 'einsatzleitung' && (
            <EinsatzleitungView
              apiSnapshot={s.apiSnapshot && !('error' in s.apiSnapshot && s.apiSnapshot.error) ? s.apiSnapshot : null}
              contactDirectory={s.contactDirectory}
              refreshContactDirectory={s.refreshContactDirectory}
              onRefreshStatus={s.checkStatus}
              onOpenSettings={() => s.openSettingsCategory('iota')}
            />
          )}
          {s.activeView.type === 'iota' && (
            <DashboardIotaHubView
              apiSnapshot={s.apiSnapshot}
              hasValidMyAddressForBalance={s.hasValidMyAddressForBalance}
              onRefreshStatus={s.checkStatus}
              addressSuggestions={s.dashboardTransferAddressSuggestions}
              recipientOptions={s.dashboardTransferRecipientOptions}
            />
          )}
          {s.activeView.type === 'boss' && s.activeView.variant && (
            <LazyBossView
              variant={s.activeView.variant as 'boss-signer' | 'pinnwand-admin'}
              apiSnapshot={s.apiSnapshot && !('error' in s.apiSnapshot && s.apiSnapshot.error) ? s.apiSnapshot : null}
            />
          )}
        </main>
      </VaultFailClosedSurface>
      ) : (
    <DeploymentProfileBackdrop status={s.apiSnapshot} hideWatermark={isEinsatzLeadHome}>
    <VaultFailClosedSurface
      active={
        applyVaultFailClosed &&
        !(softUiPauseOnly && s.sessionSignerSync.open)
      }
      onRequestUnlock={requestFailClosedUnlock}
      unlockCta={!softUiPauseOnly}
      lockedHint={
        softUiPauseOnly
          ? 'Tresor pausiert — Badge tippen oder Passwort-Dialog.'
          : browserVaultPasswordMissing
            ? 'Tresor gesperrt — Passwort eingeben.'
            : undefined
      }
      lockedDetail={softUiPauseOnly ? null : undefined}
      className={cn(
        'bg-background/80',
        isCapacitorNativePlatform()
          ? 'h-[100dvh] max-h-[100dvh] overflow-y-auto overscroll-y-contain'
          : 'min-h-screen'
      )}
    >
      {isEinsatzLeadHome ? (
        <DashboardMessengerBossHeader
          role={s.role}
          myAddressFull={s.apiSnapshot?.myAddressFull}
          onOpenSettings={s.openSettingsView}
          onLockSession={!s.locked ? onLockSession : undefined}
          vaultBannerActions={showHomeVaultBadge ? homeVaultActions : undefined}
          sessionLocked={vaultSessionLocked}
          hasKeys={browserSignerReady}
          onRefreshStatus={onRefreshStatusAndInbox}
        />
      ) : (
      <header className="border-b border-border bg-card/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary font-bold text-primary-foreground">
              M
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold text-foreground">
                  {isIotaMessengerProduct() ? PRODUCT_DISPLAY_NAME : t('brand.messenger')}
                </h1>
              </div>
              <p className="text-xs text-muted-foreground">
                {s.networkInfo || t('network.defaultLabel')}
                {s.role ? (
                  <span
                    className="ml-1 font-mono text-[10px] text-foreground/80"
                    title={t('network.roleTitle')}
                  >
                    · {t('network.role', { role: s.role })}
                  </span>
                ) : null}
              </p>
              {!IOTA_MESSENGER_UI.hideMeshStatus ? (
                <div className="mt-1">
                  <MeshStatus
                    mode={s.meshPathMode}
                    subtitle={
                      s.rpcProxyActive
                        ? t('network.meshProxySubtitle')
                        : t('network.meshDefaultSubtitle')
                    }
                  />
                </div>
              ) : null}
              <DashboardHeaderAddress address={headerMyAddressFull} />
              {!s.locked && s.backendReachable ? (
                <div className="mt-2">
                  <DashboardMyAddressPicker apiSnapshot={s.apiSnapshot} onAfterSet={s.checkStatus} />
                </div>
              ) : null}
            </div>
          </div>
          <div className="flex items-center gap-3">
            {showHomeVaultBadge ? (
              <TresorSessionBadge
                sessionLocked={vaultSessionLocked}
                hasKeys={browserSignerReady}
                actions={homeVaultActions}
              />
            ) : null}
            <button
              type="button"
              onClick={() => void s.checkStatus()}
              className="inline-flex items-center gap-1.5 rounded-md border border-foreground/25 bg-foreground px-2.5 py-1.5 text-xs font-bold text-background shadow-sm transition-colors hover:bg-foreground/90"
              title="Status neu laden"
              aria-label="Aktualisieren"
            >
              Aktualisieren
            </button>
            <div
              className={cn(
                'flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium',
                s.backendReachable === null || (s.backendReachable && s.connected === null && !s.locked)
                  ? 'bg-muted text-muted-foreground'
                  : s.locked
                    ? 'bg-amber-500/10 text-amber-400'
                    : !vaultKeysReady && s.backendReachable
                      ? 'bg-orange-500/10 text-orange-400'
                    : s.connected
                      ? 'bg-emerald-500/10 text-emerald-400'
                      : s.backendReachable
                        ? 'bg-emerald-500/10 text-emerald-400'
                        : standaloneWalletActive
                          ? 'bg-emerald-500/10 text-emerald-400'
                          : 'bg-red-500/10 text-red-400'
              )}
            >
              {s.backendReachable === null ? (
                <>
                  <div className="h-2 w-2 animate-pulse rounded-full bg-current" />
                  {t('connection.connecting')}
                </>
              ) : s.locked ? (
                <>
                  <Lock className="h-3.5 w-3.5" />
                  <span title={t('connection.vaultLockedTitle')}>{t('connection.vaultLocked')}</span>
                </>
              ) : !vaultKeysReady && s.backendReachable ? (
                <>
                  <Lock className="h-3.5 w-3.5" />
                  <span title={t('connection.vaultKeysMissingTitle')}>{t('connection.vaultKeysMissing')}</span>
                </>
              ) : s.connected ? (
                <>
                  <Wifi className="h-3.5 w-3.5" />
                  <span>{t('connection.chatConnected')}</span>
                </>
              ) : s.backendReachable ? (
                <>
                  <Wifi className="h-3.5 w-3.5 text-emerald-500/80" />
                  <span>{t('connection.vaultUnlocked')}</span>
                </>
              ) : (
                <>
                  {standaloneWalletActive ? (
                    <Wifi className="h-3.5 w-3.5 text-emerald-500/80" />
                  ) : (
                    <WifiOff className="h-3.5 w-3.5" />
                  )}
                  {standaloneWalletActive ? t('connection.standaloneActive') : t('connection.offline')}
                </>
              )}
            </div>
            {!s.locked ? (
              <button
                type="button"
                onClick={() => void onLockSession()}
                className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground sm:px-3"
                title={t('lock.buttonTitle')}
                aria-label={t('lock.button')}
              >
                <LogOut className="h-4 w-4 shrink-0" aria-hidden />
                <span className="hidden text-xs font-medium sm:inline">{t('lock.button')}</span>
              </button>
            ) : null}
            <Link
              href="/handbook?file=MESSENGER-CHAT-HANDBUCH.md"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              title={t('nav.handbook')}
              aria-label={t('nav.handbook')}
            >
              <BookOpen className="h-5 w-5" />
            </Link>
            <button
              onClick={s.openSettingsView}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              aria-label={t('nav.settings')}
            >
              <Settings className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>
      )}

      <main className={cn('mx-auto max-w-5xl px-4', isEinsatzLeadHome ? 'py-6' : 'py-8')}>
        {s.initialProfileBanner ? (
          <div
            className="mb-4 flex items-start justify-between gap-3 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100"
            role="status"
          >
            <span>{s.initialProfileBanner}</span>
            <button
              type="button"
              className="shrink-0 rounded px-2 py-0.5 text-emerald-300/90 hover:bg-emerald-500/20 hover:text-emerald-50"
              onClick={() => s.setInitialProfileBanner(null)}
              aria-label={tc('actions.close')}
            >
              ×
            </button>
          </div>
        ) : null}
        {!IOTA_MESSENGER_UI.hideBossOnboardingChoices ? (
          <StandaloneFirstStartCard apiRole={s.role} />
        ) : null}
        <OnboardingResumeCard apiSnapshot={s.apiSnapshot} />
        {!IOTA_MESSENGER_UI.hideBossHandoff && !IOTA_MESSENGER_UI.hideHandoffImport ? (
          <StandaloneHandoffActivateCard
            apiRole={s.role}
            onOpenHandoffImport={() => s.openSettingsCategory('general')}
            onActivateWallet={() => {
              setOnboardingWizardOpen(false)
              setVaultOverWizard(false)
              s.requestStandaloneWalletUnlock()
            }}
          />
        ) : null}
        <StandaloneSoloWizardCard apiSnapshot={s.apiSnapshot} />
        {!s.locked && isEinsatzLeadHome ? (
          <DashboardMessengerBossHome
            onOpenMessages={s.openMessengerChatView}
            onOpenIota={s.openIotaView}
            onOpenEinsatzleitung={s.openEinsatzleitungView}
            showEinsatzleitung={!IOTA_MESSENGER_UI.hideEinsatzleitung}
            apiSnapshot={s.apiSnapshot}
            contactDirectory={s.contactDirectory}
            myAddress={s.myAddress}
          />
        ) : null}
        {/* Solo-APK: kein Wallet auf dem Home. Sonst: eine IOTA-Kachel → Hub (Wallet+Aktivität). */}
        {!s.locked && !isEinsatzLeadHome && !standaloneApkWithoutBasis ? (
          <div className="mb-6">
            <button
              type="button"
              onClick={s.openIotaView}
              className="flex w-full items-center gap-4 rounded-2xl border border-sky-500/40 bg-gradient-to-r from-sky-500/15 to-sky-600/5 p-4 text-left transition-colors hover:border-sky-500/60 hover:from-sky-500/20"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/20 text-sky-300">
                <Wallet className="h-6 w-6" aria-hidden />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-foreground">
                  {t('bossQuickActions.iota.title', { defaultValue: 'IOTA Wallet' })}
                </p>
                <p className="text-sm text-muted-foreground">
                  {t('bossQuickActions.iota.subtitle', {
                    defaultValue: 'Überweisen, Empfangen, Aktivität',
                  })}
                </p>
              </div>
              <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
            </button>
          </div>
        ) : null}
        {/* Arbeiter/Lock im Morgendrot Projekt: Action Center. Messenger-Produkt: direkt Kacheln. */}
        {((s.role !== 'arbeiter' && s.role !== 'lock') || s.showAllTiles || liteMessengerFromApi) &&
          !isEinsatzLeadHome && (
          <>
            {/* Welcome */}
            {canAccessEinsatzleitung(s.role) && !isEinsatzLeadHome ? (
              <div className="mb-6">
                <button
                  type="button"
                  onClick={s.openEinsatzleitungView}
                  className="flex w-full items-center gap-4 rounded-2xl border border-amber-500/40 bg-gradient-to-r from-amber-500/15 to-amber-600/5 p-4 text-left transition-colors hover:border-amber-500/60 hover:from-amber-500/20"
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/20 text-amber-600">
                    <Crown className="h-6 w-6" aria-hidden />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground">{t('welcomeEinsatz.title')}</p>
                    <p className="text-sm text-muted-foreground">{t('welcomeEinsatz.subtitle')}</p>
                  </div>
                  <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
                </button>
              </div>
            ) : null}
            <div className="mb-8 text-center">
              <h2 className="text-2xl font-bold text-foreground">Was möchtest du tun?</h2>
              <p className="mt-1 text-muted-foreground">Wähle eine Funktion, um loszulegen</p>
            </div>

            {/* Feature Cards — ein Einstieg „Nachrichten“ (öffnet Posteingang); kein zweiter CTA. */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleFeatures.map((feature) => (
            <div
              key={feature.id}
              className="group relative overflow-hidden rounded-2xl border border-border bg-card transition-all hover:border-primary/50"
              onMouseEnter={() => setHoveredFeature(feature.id)}
              onMouseLeave={() => setHoveredFeature(null)}
            >
              {/* Header */}
              <div className="flex items-center gap-3 border-b border-border p-4">
                <div
                  className={cn(
                    'flex h-12 w-12 items-center justify-center rounded-xl border transition-colors',
                    feature.color
                  )}
                >
                  {feature.icon}
                </div>
                <div>
                  <h3 className="flex items-center gap-2 font-semibold text-foreground">
                    {feature.title}
                    {feature.id === 'chat' && s.pendingHandshakeCount > 0 ? (
                      <span
                        className="inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white"
                        title={`${s.pendingHandshakeCount} Handshake-Anfrage(n) — in Nachrichten → Posteingang`}
                      >
                        {s.pendingHandshakeCount}
                      </span>
                    ) : null}
                  </h3>
                  <p className="text-sm text-muted-foreground">{feature.subtitle}</p>
                </div>
              </div>

              {/* Variants */}
              <div className="p-2">
                {feature.variants.map((variant) => (
                  <button
                    key={variant.id}
                    onClick={() => s.handleSelectFeature(feature.id, variant.id)}
                    className="flex w-full items-center justify-between rounded-xl p-3 text-left transition-colors hover:bg-accent"
                  >
                    <div>
                      <span className="block font-medium text-foreground">{variant.title}</span>
                      <span className="block text-sm text-muted-foreground">{variant.hint}</span>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1" />
                  </button>
                ))}
              </div>
            </div>
          ))}
            </div>
          </>
        )}

        {/* Quick Hint: nur wenn Backend wirklich nicht erreichbar */}
        {s.backendReachable === false && (
          <div className="mt-8 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 text-center">
            <MessengerDashboardOfflineHint />
          </div>
        )}
        {!s.locked &&
        !isEinsatzLeadHome &&
        liteMessengerFromApi &&
        !IOTA_MESSENGER_UI.hideSos ? (
          <div className="mt-16 flex justify-center pb-1">
            <DashboardSosEmergencyButton
              onOpenMessages={s.openMessengerChatView}
              apiStatus={s.apiSnapshot}
              contactDirectory={s.contactDirectory}
              myAddress={s.myAddress}
            />
          </div>
        ) : null}
      </main>
    </VaultFailClosedSurface>
    </DeploymentProfileBackdrop>
      )}
    </>
  )
}
