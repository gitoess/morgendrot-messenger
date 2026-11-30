/**
 * F2: Mode-Tabs / Caps für Evidence-Image-Viewer (ohne UI).
 */

export type EvidenceImageViewerMode =
  | 'object'
  | 'owner'
  | 'mint'
  | 'wire'
  | 'mailbox'
  | 'guthaben'
  | 'zeitkapsel'
  | 'zustand'

export const ALL_EVIDENCE_MODES: { id: EvidenceImageViewerMode; label: string }[] = [
  { id: 'wire', label: 'Posteingang-Bilder' },
  { id: 'mailbox', label: 'Chain-Text' },
  { id: 'owner', label: 'Eigene NFT anzeigen' },
  { id: 'object', label: 'NFT Suche' },
  { id: 'mint', label: 'Minten' },
  { id: 'guthaben', label: 'NFT gesichert' },
  { id: 'zeitkapsel', label: 'Verleihen / Zurückholen' },
  { id: 'zustand', label: 'Zustands-NFT' },
]

export const BROWSE_MODE_IDS: readonly EvidenceImageViewerMode[] = [
  'wire',
  'mailbox',
  'owner',
  'object',
]

export const ACT_MODE_IDS: readonly EvidenceImageViewerMode[] = [
  'mint',
  'guthaben',
  'zeitkapsel',
  'zustand',
]

export const NFT_WALLET_MODES: EvidenceImageViewerMode[] = [
  'owner',
  'object',
  'mint',
  'guthaben',
  'zeitkapsel',
  'zustand',
]
