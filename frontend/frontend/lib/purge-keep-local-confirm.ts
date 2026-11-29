/**
 * Burn-Dialoge: Chain-Purge + optionale lokale Kopie.
 * Zweites confirm: OK = Kopie behalten (natürliche Frage), Abbrechen = auch lokal weg.
 */

export function confirmChainPurgeStart(opts?: { stealth?: boolean; count?: number }): boolean {
  if (typeof window === 'undefined') return false
  const n = opts?.count && opts.count > 1 ? opts.count : 0
  if (n > 1) {
    return window.confirm(
      `${n} Nachricht(en) von der Chain löschen?\n\n` +
        'Storage-Rebate; Explorer behält die Send-TX.\n\n' +
        'Danach wirst du gefragt, ob eine lokale Kopie bleiben soll.'
    )
  }
  if (opts?.stealth) {
    return window.confirm(
      'Tarnmodus-Eintrag on-chain löschen?\n\n' +
        'Sender und Empfänger können das. Storage-Rebate; Send-TX bleibt im Explorer.\n\n' +
        'Danach wirst du gefragt, ob eine lokale Kopie bleiben soll.'
    )
  }
  return window.confirm(
    'Mailbox-Eintrag jetzt von der Chain löschen (Burn / Storage-Rebate)?\n\n' +
      'Nur Sender oder Empfänger dürfen (Team-Broadcast: Original-Sender).\n\n' +
      'Danach wirst du gefragt, ob eine lokale Kopie bleiben soll.'
  )
}

/**
 * @returns `true` = lokale Kopie behalten; `false` = auch lokal entfernen.
 * OK = behalten (wie die Frage gelesen wird).
 */
export function confirmKeepLocalCopyAfterChainPurge(): boolean {
  if (typeof window === 'undefined') return true
  return window.confirm(
    'Lokale Kopie behalten?\n\n' +
      'OK = Ja, in Posteingang/Ausgang behalten (nur noch lokal, nicht mehr burnbar)\n' +
      'Abbrechen = Nein, auch lokal aus der Liste entfernen'
  )
}
