/**
 * Freie Feldliste in `note` (JSON, ≤512 B). HTML-Karte nur als Anzeige.
 * Bild/SVG in `ui_bytes` ist die Vorschau und wird beim Speichern der Felder nicht ersetzt.
 * Alte Scheckheft/Tabelle/Spielstand-Notizen werden beim Laden in Felder übersetzt.
 */

import { STATE_NFT_TXB_CAPS } from '@/frontend/lib/state-nft-txb'

export type StateNftField = { n: string; v: string }

export type StateNftPayload = { v: 1; k: 'fields'; rows: StateNftField[] }

const MAX_LABEL = 40
const MAX_VALUE = 80

export function emptyPayload(): StateNftPayload {
  return { v: 1, k: 'fields', rows: [{ n: '', v: '' }] }
}

function clip(s: unknown, max: number): string {
  return String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
}

function asRows(raw: unknown): StateNftField[] {
  if (!Array.isArray(raw)) return []
  const rows: StateNftField[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const o = item as Record<string, unknown>
    const n = clip(o.n ?? o.name ?? o.date, MAX_LABEL)
    const v = clip(o.v ?? o.value ?? o.text, MAX_VALUE)
    if (!n && !v) continue
    rows.push({ n, v })
  }
  return rows
}

/** Alte kind-Notizen und Klartext → dieselbe Feldliste. */
export function parseStateNftPayload(note: string): StateNftPayload {
  const t = (note || '').trim()
  if (!t) return emptyPayload()
  try {
    const j = JSON.parse(t) as Record<string, unknown>
    if (j && j.v === 1 && j.k === 'fields') {
      const rows = asRows(j.rows)
      return { v: 1, k: 'fields', rows: rows.length ? rows : [{ n: '', v: '' }] }
    }
    if (j && j.v === 1 && j.k === 'ledger' && Array.isArray(j.entries)) {
      const rows = asRows(j.entries)
      return { v: 1, k: 'fields', rows: rows.length ? rows : [{ n: '', v: '' }] }
    }
    if (j && j.v === 1 && j.k === 'table' && Array.isArray(j.rows)) {
      const cols = Array.isArray(j.cols) ? j.cols.map((c) => clip(c, 20)) : ['A', 'B']
      const rows = (j.rows as unknown[]).map((r) => {
        const pair = Array.isArray(r) ? r : []
        return { n: clip(pair[0], MAX_LABEL), v: clip(pair[1] ?? cols[1], MAX_VALUE) }
      }).filter((r) => r.n || r.v)
      return { v: 1, k: 'fields', rows: rows.length ? rows : [{ n: '', v: '' }] }
    }
    if (j && j.v === 1 && j.k === 'game') {
      return {
        v: 1,
        k: 'fields',
        rows: [
          { n: 'Punkte', v: clip(j.score, 12) },
          { n: 'Level', v: clip(j.level, 12) },
          { n: 'Leben', v: clip(j.lives, 12) },
        ],
      }
    }
  } catch {
    /* Klartext */
  }
  return { v: 1, k: 'fields', rows: [{ n: 'Notiz', v: clip(t, MAX_VALUE) }] }
}

export function serializeStateNftPayload(p: StateNftPayload): string {
  const rows = p.rows
    .map((r) => ({ n: clip(r.n, MAX_LABEL), v: clip(r.v, MAX_VALUE) }))
    .filter((r) => r.n || r.v)
  const s = JSON.stringify({ v: 1, k: 'fields', rows })
  if (s.length > STATE_NFT_TXB_CAPS.MAX_NOTE) {
    throw new Error(
      `Felder zu groß (${s.length} B, max. ${STATE_NFT_TXB_CAPS.MAX_NOTE}). Weniger oder kürzer.`
    )
  }
  return s
}

export function stateValueFromPayload(p: StateNftPayload): number {
  return p.rows.filter((r) => clip(r.n, 1) || clip(r.v, 1)).length
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** HTML-Karte der Feldliste. Nur wenn keine Bild/SVG-Vorschau liegt. */
export function buildStateNftHtml(name: string, p: StateNftPayload): string {
  const title = esc((name || 'Zustand').slice(0, 48))
  const body = p.rows
    .filter((r) => clip(r.n, 1) || clip(r.v, 1))
    .map((r) => `<tr><td>${esc(clip(r.n, MAX_LABEL))}</td><td>${esc(clip(r.v, MAX_VALUE))}</td></tr>`)
    .join('')
  return (
    `<!doctype html><html><head><meta charset="utf-8"><style>
body{font-family:system-ui;margin:12px;background:#111;color:#eee}
h1{font-size:16px;margin:0 0 8px}table{width:100%;border-collapse:collapse;font-size:12px}
td{border:1px solid #333;padding:4px 6px;text-align:left}td:first-child{color:#9ca3af;width:38%}
</style></head><body><h1>${title}</h1>
<table>${body || '<tr><td>Felder</td><td>leer</td></tr>'}</table>
</body></html>`
  )
}

export type StateNftUiKind = 'empty' | 'card' | 'cover'

/** Bild und SVG bleiben die Vorschau. Die erzeugte HTML-Karte darf beim Speichern neu geschrieben werden. */
export function classifyStateNftUi(bytes: Uint8Array | null | undefined): StateNftUiKind {
  if (!bytes || bytes.length === 0) return 'empty'
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'cover'
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'cover'
  if (bytes.length >= 6 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return 'cover'
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return 'cover'
  }
  const head = new TextDecoder('utf-8', { fatal: false }).decode(bytes.slice(0, 80)).trimStart().toLowerCase()
  if (head.startsWith('<svg') || head.startsWith('<?xml')) return 'cover'
  if (head.startsWith('<!doctype html') || head.startsWith('<html')) return 'card'
  return 'cover'
}

export function stateNftUiMime(bytes: Uint8Array): string | null {
  const kind = classifyStateNftUi(bytes)
  if (kind === 'empty') return null
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8) return 'image/jpeg'
  if (bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50) return 'image/png'
  if (bytes.length >= 3 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return 'image/gif'
  if (bytes.length >= 12 && bytes[8] === 0x57 && bytes[9] === 0x45) return 'image/webp'
  const head = new TextDecoder('utf-8', { fatal: false }).decode(bytes.slice(0, 80)).trimStart().toLowerCase()
  if (head.startsWith('<svg') || head.startsWith('<?xml')) return 'image/svg+xml'
  if (head.startsWith('<!doctype html') || head.startsWith('<html')) return 'text/html'
  return null
}

export const STATE_NFT_COVER_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml,.svg'
export const STATE_NFT_UI_MAX = STATE_NFT_TXB_CAPS.MAX_UI
