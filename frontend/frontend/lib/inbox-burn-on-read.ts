/**
 * Opt-in Burn-on-read: nach dem Lesen Chain-Burn vorschlagen (kein Auto ohne Bestätigung).
 * UI sagt „Burn“ — technisch weiterhin Mailbox-Purge (`/purge-msg`).
 */
const LS_KEY = 'morgendrot.inbox.burnOnRead.v1'

export const INBOX_BURN_ON_READ_CHANGED = 'morgendrot:inbox-burn-on-read-changed'

export function readBurnOnReadEnabled(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(LS_KEY) === '1'
  } catch {
    return false
  }
}

export function writeBurnOnReadEnabled(on: boolean): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(LS_KEY, on ? '1' : '0')
    window.dispatchEvent(new CustomEvent(INBOX_BURN_ON_READ_CHANGED, { detail: { enabled: on } }))
  } catch {
    /* ignore */
  }
}

export const BURN_ON_READ_CONFIRM =
  'Mailbox-Eintrag jetzt von der Chain löschen (Burn / Storage-Rebate)?\n\n' +
  'Nur Sender oder Empfänger dürfen (Team-Broadcast: Original-Sender). TTL ist Hinweis, kein Fremd-Burn.\n\n' +
  'Objekt verschwindet aus dem Postfach; Explorer behält Send-TX/Events.\n\n' +
  'Nur Mailbox-Nachrichten sind burnbar; reine Events („Nur Wallet-Adresse“) nicht.'

/** Kurzer UI-Hinweis wenn Burn an, aber die Zeile ein Event ist. */
export const BURN_EVENT_NOT_PURGEABLE_HINT =
  'Burn-on-read: diese Zeile ist ein Event — nicht löschbar (nur lokal ausblenden). In den Sendeoptionen ist Event bei aktivem Burn ausgeblendet; künftig Mailbox wählen.'
