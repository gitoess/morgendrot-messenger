/**
 * F2 Paket 3: Title/Disabled-Texte für .morg-pkg Import/Export (Inbox-Toolbar).
 */

export type MorgPkgToolbarApiStatus = {
  locked?: boolean
  connected?: boolean
  connectedAddresses?: readonly string[]
} | null

export function morgPkgImportDisabled(apiStatus: MorgPkgToolbarApiStatus): boolean {
  return apiStatus?.locked === true
}

export function morgPkgImportTitle(apiStatus: MorgPkgToolbarApiStatus): string {
  if (apiStatus?.locked) return 'Tresor entsperren, um .morg-pkg zu öffnen.'
  if (apiStatus?.connected !== true) {
    return 'Import starten: Tresor offen. Zum Entschlüsseln brauchst du Handshake/Connect mit dem Absender der Datei.'
  }
  return 'Verschlüsseltes .morg-pkg vom Partner in den lokalen Posteingang importieren.'
}

export function morgPkgDeviceTitle(apiStatus: MorgPkgToolbarApiStatus, busy: boolean): string {
  if (busy) return 'Paket wird erstellt…'
  if (apiStatus?.locked) return 'Tresor entsperren.'
  if (!apiStatus?.connectedAddresses?.length) {
    return 'Zuerst Partner verbinden (Handshake) — Export verschlüsselt für verbundenen 0x-Partner.'
  }
  return 'Partner gewählt → Dateien wählen → verschlüsseltes .morg-pkg zum Weitergeben.'
}
