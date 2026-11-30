/**
 * Lab NFT Viewer — öffnet die gehärtete Offline-HTML unter /lab/viewer-gated.html
 * (oder Pref-URL). Kein Messenger-Kern; nur Deep-Link mit Object-ID.
 */

export const LAB_NFT_VIEWER_LS_KEY = 'morgendrot.labNftViewerUrl.v1'

/** Default relativ zur Next-App (static public/). */
export const LAB_NFT_VIEWER_DEFAULT_PATH = '/lab/viewer-gated.html'

const OBJECT_ID_RE = /^0x[0-9a-fA-F]{64}$/

export function isPlausibleLabObjectId(id: string): boolean {
  return OBJECT_ID_RE.test(id.trim())
}

export function readLabNftViewerBaseUrl(): string {
  if (typeof window === 'undefined') return LAB_NFT_VIEWER_DEFAULT_PATH
  try {
    const raw = window.localStorage.getItem(LAB_NFT_VIEWER_LS_KEY)?.trim()
    if (raw) return raw
  } catch {
    /* ignore */
  }
  return LAB_NFT_VIEWER_DEFAULT_PATH
}

export function writeLabNftViewerBaseUrl(url: string | null): void {
  if (typeof window === 'undefined') return
  try {
    const t = (url || '').trim()
    if (!t || t === LAB_NFT_VIEWER_DEFAULT_PATH) {
      window.localStorage.removeItem(LAB_NFT_VIEWER_LS_KEY)
      return
    }
    window.localStorage.setItem(LAB_NFT_VIEWER_LS_KEY, t)
  } catch {
    /* ignore */
  }
}

/** Mappt Direkt-RPC auf Lab-Select (Testnet/Mainnet Cafe). */
export function labViewerNetworkHintFromRpc(rpcUrl: string | null | undefined): 'testnet' | 'mainnet' | null {
  const u = (rpcUrl || '').toLowerCase()
  if (!u) return null
  if (u.includes('mainnet')) return 'mainnet'
  if (u.includes('testnet')) return 'testnet'
  return null
}

export function buildLabNftViewerHref(input?: {
  objectId?: string | null
  rpcUrl?: string | null
  baseUrl?: string
}): string | { error: string } {
  const id = (input?.objectId || '').trim()
  if (id && !isPlausibleLabObjectId(id)) {
    return { error: 'Keine gültige Object-ID (0x + 64 Hex).' }
  }
  const base = (input?.baseUrl || readLabNftViewerBaseUrl()).trim() || LAB_NFT_VIEWER_DEFAULT_PATH
  let url: URL
  try {
    url = new URL(base, typeof window !== 'undefined' ? window.location.origin : 'http://localhost')
  } catch {
    return { error: 'Lab-Viewer-URL ungültig.' }
  }
  if (id) url.searchParams.set('id', id)
  const net = labViewerNetworkHintFromRpc(input?.rpcUrl)
  if (net === 'mainnet') {
    url.searchParams.set('rpc', 'https://api.mainnet.iota.cafe')
  } else if (net === 'testnet') {
    url.searchParams.set('rpc', 'https://api.testnet.iota.cafe')
  }
  return url.toString()
}

/**
 * Öffnet Lab-Viewer in neuem Tab (Object-ID optional).
 * Zuerst Anchor-Click (weniger Popup-Blocker), dann window.open; sonst Link kopieren.
 */
export function openLabNftViewer(input?: {
  objectId?: string | null
  rpcUrl?: string | null
}): { ok: true } | { ok: false; error: string } {
  const href = buildLabNftViewerHref(input)
  if (typeof href === 'object' && 'error' in href) return { ok: false, error: href.error }
  if (typeof window === 'undefined') return { ok: false, error: 'Nur im Browser.' }
  let absolute = href
  try {
    absolute = new URL(href, window.location.href).toString()
  } catch {
    /* relativ belassen */
  }
  try {
    const a = document.createElement('a')
    a.href = absolute
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    a.style.display = 'none'
    document.body.appendChild(a)
    a.click()
    a.remove()
    return { ok: true }
  } catch {
    /* fall through */
  }
  try {
    const w = window.open(absolute, '_blank', 'noopener,noreferrer')
    if (w) return { ok: true }
  } catch {
    /* fall through */
  }
  try {
    void navigator.clipboard.writeText(absolute)
    return {
      ok: false,
      error: 'Popup blockiert — Lab-Link in Zwischenablage. Einfügen / Popup erlauben.',
    }
  } catch {
    return { ok: false, error: 'Popup blockiert — bitte Popup erlauben.' }
  }
}
