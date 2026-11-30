/**
 * F0 Secrets-Hygiene (Report + Gate):
 * Failt, wenn riskante Pfade getrackt sind.
 * Kein Inhaltsscan von Secrets — nur Git-Pfadregeln.
 */
import { execSync } from 'child_process'
import path from 'path'

const repo = process.cwd()

function trackedFiles() {
  const out = execSync('git ls-files -z', { cwd: repo, encoding: 'buffer' })
  return out
    .toString('utf8')
    .split('\0')
    .map((s) => s.replace(/\\/g, '/'))
    .filter(Boolean)
}

/** Getrackte Pfade, die nicht im Repo sein sollten. */
const FORBIDDEN = [
  { re: /(^|\/)\.env$/i, why: 'Root/.env (persönlich)' },
  { re: /(^|\/)\.env\.local$/i, why: '.env.local' },
  { re: /(^|\/)\.morgendrot-secrets(\.|$)/i, why: '.morgendrot-secrets*' },
  { re: /\.mnemonic\.local$/i, why: '*.mnemonic.local' },
  { re: /(^|\/)exports\/\.w[12]-mnemonic\.local$/i, why: 'exports W1/W2 mnemonic' },
  { re: /tools\/ffmpeg\/bin\/(ffmpeg|ffplay|ffprobe)(\.exe)?$/i, why: 'ffmpeg Binary' },
  { re: /^exports\/.*\.zip$/i, why: 'exports/*.zip Smoke-Artefakt' },
  { re: /^exports\/iota-messenger-exe-c-prod\//i, why: 'EXE-C Bundle' },
  { re: /^exports\/messenger-desktop-exe-c-/i, why: 'EXE-C Portable-Baum' },
]

/** Erlaubt: Templates / Examples. */
function isAllowedException(file) {
  if (/\.env\.example$/i.test(file)) return true
  if (/^env\/roles\/[^/]+\.env$/i.test(file)) return true
  if (/^env\/monitor\.env$/i.test(file)) return true
  if (/^tools\/iota-messenger\/overlays\/\.env\.example$/i.test(file)) return true
  return false
}

const files = trackedFiles()
const hits = []
for (const file of files) {
  if (isAllowedException(file)) continue
  for (const rule of FORBIDDEN) {
    if (rule.re.test(file)) {
      hits.push({ file, why: rule.why })
      break
    }
  }
}

const report = {
  kind: 'f0-secrets-hygiene',
  checkedAt: new Date().toISOString(),
  trackedCount: files.length,
  forbiddenHits: hits.length,
  hits,
  notes: [
    'env/roles/*.env und env/monitor.env = Templates (ROLE/UI), keine Mnemonics — OK getrackt.',
    'Persönliche .env / .morgendrot-secrets* / EXE-C-Builds müssen in .gitignore bleiben.',
  ],
}

const outPath = path.join(repo, 'docs', 'F0-SECRETS-REPORT.json')
try {
  const fs = await import('fs')
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n')
} catch {
  /* optional */
}

if (hits.length) {
  console.error('[check-secrets-hygiene] FAIL — getrackte Risiko-Pfade:')
  for (const h of hits) console.error(`  - ${h.file} (${h.why})`)
  process.exit(1)
}

console.log(
  `[check-secrets-hygiene] OK — ${files.length} getrackte Dateien, 0 Forbidden-Hits. Report: docs/F0-SECRETS-REPORT.json`
)
