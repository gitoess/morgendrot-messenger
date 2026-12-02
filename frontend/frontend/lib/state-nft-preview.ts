/** Einfache SVG-Karte für StateNft — kein manuelles HTML nötig. */

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

export function buildStateNftPreviewSvg(input: {
  name: string
  kindLabel: string
  value: number
  note: string
}): string {
  const title = escapeXml((input.name || 'Zustand').slice(0, 40))
  const kind = escapeXml(input.kindLabel.slice(0, 24))
  const note = escapeXml((input.note || '').slice(0, 48))
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="120">` +
    `<rect width="100%" height="100%" rx="8" fill="#161616"/>` +
    `<text x="16" y="28" fill="#9ca3af" font-size="12" font-family="system-ui">${kind}</text>` +
    `<text x="16" y="56" fill="#f3f4f6" font-size="20" font-family="system-ui">${title}</text>` +
    `<text x="16" y="88" fill="#e5e7eb" font-size="28" font-family="system-ui">${input.value}</text>` +
    (note
      ? `<text x="100" y="88" fill="#9ca3af" font-size="12" font-family="system-ui">${note}</text>`
      : '') +
    `</svg>`
  )
}
