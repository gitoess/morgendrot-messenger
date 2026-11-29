/**
 * EXE-C Production-Bundle:
 * - Next: `EXE_C_STANDALONE=1 next build` → `.next/standalone` (+ static/public)
 * - Backend: nur Runtime-Deps (`npm install --omit=dev`), kein Vitest/ESLint
 * - Keine persönlichen `.env` / `.morgendrot-secrets*` / `exports/` im Bundle
 */
import fs from 'fs'
import path from 'path'
import { execSync } from 'child_process'

const repo = process.cwd()
const out = path.join(repo, 'exports', 'iota-messenger-exe-c-prod')
const frontendDir = path.join(repo, 'frontend')

function run(cmd, cwd = repo, env = {}) {
  execSync(cmd, {
    cwd,
    stdio: 'inherit',
    env: { ...process.env, ...env },
    shell: true,
  })
}

function rmrf(p) {
  if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true })
}

function copyDirFiltered(from, to, opts = {}) {
  const skipNames = new Set([
    'node_modules',
    '.next',
    '.next-b',
    '.git',
    'coverage',
    'tmp',
    'test-results',
    'playwright-report',
    'e2e',
    'android',
    ...(opts.skipNames || []),
  ])
  const skipFileRe = opts.skipFileRe || null
  fs.mkdirSync(to, { recursive: true })
  for (const ent of fs.readdirSync(from, { withFileTypes: true })) {
    if (skipNames.has(ent.name)) continue
    if (ent.name === '.env' || /^\.env\./.test(ent.name)) {
      if (ent.name !== '.env.example') continue
    }
    if (/\.morgendrot-secrets/i.test(ent.name)) continue
    if (ent.name === 'exports') continue
    const src = path.join(from, ent.name)
    const dst = path.join(to, ent.name)
    if (ent.isDirectory()) {
      if (opts.skipTestDirs && /(^|\/)(__tests__|tests?)$/i.test(ent.name)) continue
      copyDirFiltered(src, dst, opts)
      continue
    }
    if (skipFileRe && skipFileRe.test(ent.name)) continue
    fs.copyFileSync(src, dst)
  }
}

function writeBackendPackageJson(backendDir) {
  const srcPkg = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8'))
  const deps = { ...(srcPkg.dependencies || {}) }
  // Runtime-Starter für TS ohne Dev-Toolchain
  deps.tsx = deps.tsx || '^4.21.0'
  deps['@morgendrot/shared'] = 'file:./src/shared'
  deps['@morgendrot/core'] = 'file:./packages/morgendrot-core'
  // Keine Dev-Deps (Vitest/Playwright/…)
  const pkg = {
    name: 'iota-messenger-exe-c-backend',
    version: '0.1.0',
    private: true,
    type: 'module',
    scripts: {
      start: 'tsx src/start-with-secrets.ts',
    },
    dependencies: deps,
  }
  fs.writeFileSync(path.join(backendDir, 'package.json'), JSON.stringify(pkg, null, 2) + '\n')
}

function findStandaloneServer(standaloneRoot) {
  const candidates = [
    path.join(standaloneRoot, 'server.js'),
    path.join(standaloneRoot, 'frontend', 'server.js'),
  ]
  for (const c of candidates) {
    if (fs.existsSync(c)) return c
  }
  // Suche flach
  const walk = (dir, depth) => {
    if (depth > 3) return null
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, ent.name)
      if (ent.isFile() && ent.name === 'server.js') return p
      if (ent.isDirectory() && ent.name !== 'node_modules') {
        const hit = walk(p, depth + 1)
        if (hit) return hit
      }
    }
    return null
  }
  return walk(standaloneRoot, 0)
}

console.log('EXE-C Production-Bundle →', out)
rmrf(out)
fs.mkdirSync(out, { recursive: true })

// 1) Next Production-Standalone im bestehenden frontend/ bauen (nutzt installierte Deps)
console.log('Next build (EXE_C_STANDALONE=1)…')
// NEXT_PUBLIC_* müssen in derselben Shell-Zeile stehen (Windows `npm run build:messenger`
// setzt nur MORG_PRODUCT via `set …&&` — Parent-Env für PRODUCT_ID kam nicht zuverlässig an
// → Caps blieben Morgendrot / SOS+Handoff sichtbar).
run(
  'npx --no-install next build',
  frontendDir,
  {
    EXE_C_STANDALONE: '1',
    NEXT_PUBLIC_MORG_PRODUCT: 'messenger',
    NEXT_PUBLIC_PRODUCT_ID: 'iota-messenger',
    NODE_ENV: 'production',
    NEXT_TELEMETRY_DISABLED: '1',
  }
)

const standaloneSrc = path.join(frontendDir, '.next', 'standalone')
if (!fs.existsSync(standaloneSrc)) {
  console.error('Fehlt nach Build:', standaloneSrc)
  process.exit(1)
}

const nextOut = path.join(out, 'next')
fs.cpSync(standaloneSrc, nextOut, { recursive: true })
const serverJs = findStandaloneServer(nextOut)
if (!serverJs) {
  console.error('server.js in standalone nicht gefunden unter', nextOut)
  process.exit(1)
}
const serverDir = path.dirname(serverJs)
const staticSrc = path.join(frontendDir, '.next', 'static')
const staticDst = path.join(serverDir, '.next', 'static')
fs.mkdirSync(path.dirname(staticDst), { recursive: true })
if (fs.existsSync(staticSrc)) fs.cpSync(staticSrc, staticDst, { recursive: true })
const publicSrc = path.join(frontendDir, 'public')
const publicDst = path.join(serverDir, 'public')
if (fs.existsSync(publicSrc)) fs.cpSync(publicSrc, publicDst, { recursive: true })
fs.writeFileSync(
  path.join(out, 'next-server-relpath.txt'),
  path.relative(out, serverJs).replace(/\\/g, '/') + '\n',
  'utf8'
)
console.log('Next standalone server:', path.relative(out, serverJs))

// 2) Backend pruned
const backendDir = path.join(out, 'backend')
fs.mkdirSync(backendDir, { recursive: true })
copyDirFiltered(path.join(repo, 'src'), path.join(backendDir, 'src'), {
  skipFileRe: /\.(test|spec)\.(ts|js|mjs|cjs)$/i,
  skipTestDirs: true,
})
copyDirFiltered(
  path.join(repo, 'packages', 'morgendrot-core'),
  path.join(backendDir, 'packages', 'morgendrot-core'),
  { skipFileRe: /\.(test|spec)\.(ts|js)$/i, skipTestDirs: true }
)
if (fs.existsSync(path.join(repo, 'tsconfig.json'))) {
  fs.copyFileSync(path.join(repo, 'tsconfig.json'), path.join(backendDir, 'tsconfig.json'))
}
writeBackendPackageJson(backendDir)
console.log('Backend npm install --omit=dev…')
run('npm install --omit=dev', backendDir)

// 3) Gewicht streichen (Runtime: kein typescript/@types; keine Source-Maps/Markdown)
function pruneRuntimeFat(root) {
  // Nur bekannte Dev-/Typ-Pakete — keine generischen "test"/"docs"-Ordner (zerlegt sonst Deps)
  const dropPkgNames = new Set(['typescript', 'ts-node', 'eslint', 'vitest', 'prettier'])
  const walk = (dir, depth) => {
    if (depth > 14 || !fs.existsSync(dir)) return
    let ents
    try {
      ents = fs.readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const ent of ents) {
      const p = path.join(dir, ent.name)
      if (ent.isDirectory()) {
        const parent = path.basename(dir)
        const inNm = parent === 'node_modules' || parent.startsWith('@')
        if (inNm && dropPkgNames.has(ent.name)) {
          rmrf(p)
          continue
        }
        if (parent === 'node_modules' && ent.name === '@types') {
          rmrf(p)
          continue
        }
        walk(p, depth + 1)
        continue
      }
      if (/\.(map|md)$/i.test(ent.name)) {
        try {
          fs.unlinkSync(p)
        } catch {
          /* ignore */
        }
      }
    }
  }
  walk(root, 0)
}

console.log('Prune fat (typescript/maps/tests)…')
pruneRuntimeFat(path.join(backendDir, 'node_modules'))
pruneRuntimeFat(path.join(nextOut, 'node_modules'))
pruneRuntimeFat(path.join(serverDir, 'node_modules'))
// file:-Package: deps sind gehoistet — Nested-node_modules doppelt
rmrf(path.join(backendDir, 'packages', 'morgendrot-core', 'node_modules'))
rmrf(path.join(backendDir, 'src', 'shared', 'node_modules'))

// 4) Nur Template-Env (keine persönlichen Secrets)
const overlayEnv = path.join(repo, 'tools', 'iota-messenger', 'overlays', '.env.example')
fs.copyFileSync(overlayEnv, path.join(out, '.env.example'))

// Marker
fs.writeFileSync(
  path.join(out, 'BUNDLE-META.json'),
  JSON.stringify(
    {
      kind: 'exe-c-production',
      builtAt: new Date().toISOString(),
      product: 'iota-messenger',
      nextServer: path.relative(out, serverJs).replace(/\\/g, '/'),
      pruned: true,
    },
    null,
    2
  ) + '\n'
)

console.log('EXE-C Production-Bundle fertig:', out)
console.log('Enthält kein persönliches .env / keine secrets / kein exports/.')
