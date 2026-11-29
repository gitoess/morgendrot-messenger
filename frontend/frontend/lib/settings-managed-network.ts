/**
 * Einstellungen → IOTA: „Wo senden?“ + Gas-Faucet nur hinter managedNetwork.
 * Boss/Kommandant und Solo/APK schon; IOTA-Messenger-Edition ebenfalls
 * (sonst ROLE=messenger + laufende Basis → nur System-Identity ohne Gas/Mainnet).
 * @see docs/IOTA-MESSENGER-EDITION-V1.md Feldnotiz 2026-11-17 / 2026-11-29
 */
export function shouldUseManagedNetworkSettings(input: {
  role?: string | null
  isIotaMessengerProduct?: boolean
  isStandaloneSoloPath?: boolean
  isStandaloneMessengerWithoutBasis?: boolean
}): boolean {
  const role = (input.role || '').trim().toLowerCase()
  if (role === 'boss' || role === 'kommandant') return true
  if (input.isIotaMessengerProduct) return true
  if (input.isStandaloneSoloPath) return true
  if (input.isStandaloneMessengerWithoutBasis) return true
  return false
}
