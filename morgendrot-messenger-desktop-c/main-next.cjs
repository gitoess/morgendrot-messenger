'use strict';

/**
 * EXE-C Launcher — Production:
 * - Next: standalone server.js (kein next dev)
 * - Backend: pruned bundle + tsx
 * - Nutzerdaten: %APPDATA%\Morgendrot-Messenger\
 * - Ein Fenster, einmalige Navigation (kein Splash-Reload-Loop)
 */

const { app, BrowserWindow, dialog, session } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const net = require('net');
const os = require('os');
const { spawn, execFileSync } = require('child_process');
const { CSP_ENFORCE } = require('../scripts/csp.cjs');

let API_PORT = Number(process.env.API_PORT || 3342);
let UI_PORT = Number(process.env.UI_PORT || 3341);
/** Host, der beim Bereitschaftscheck wirklich geantwortet hat. */
let uiReachableHost = '127.0.0.1';
const USER_DATA_DIR_NAME = 'Morgendrot-Messenger';

let backend = null;
let nextProc = null;
let mainWindow = null;
/** true nach erfolgreicher einmaliger Navigation zur UI — nie für Poll-Reloads zurücksetzen */
let uiCommitted = false;
let uiNavigateInFlight = false;
let pollTimer = null;
let shuttingDown = false;
let userDataDir = '';
let bundleRoot = '';
let failHint = '';
let startFailedShown = false;

function noteFail(msg) {
  const line = String(msg || '').replace(/\s+/g, ' ').trim().slice(0, 400);
  if (!line) return;
  dlog(line);
  failHint = (failHint + '\n' + line).split('\n').filter(Boolean).slice(-6).join('\n');
}

function showStartFailed(extra) {
  if (startFailedShown || uiCommitted || shuttingDown) return;
  startFailedShown = true;
  stopPoll();
  dialog.showErrorBox(
    'IOTA Messenger',
    'Start fehlgeschlagen (UI :' +
      UI_PORT +
      ' / API :' +
      API_PORT +
      ').' +
      (extra ? '\n' + extra : '') +
      (failHint ? '\n\n' + failHint : '') +
      '\nLog: ' +
      DEBUG_LOG +
      '\nNutzerdaten: ' +
      userDataDir
  );
}

function getBundleRoot() {
  if (app.isPackaged) return path.join(process.resourcesPath, 'app-bundle');
  const prod = path.resolve(__dirname, '..', 'exports', 'iota-messenger-exe-c-prod');
  if (fs.existsSync(prod)) return prod;
  return path.resolve(__dirname, '..', 'exports', 'iota-messenger-exe-c-bundle');
}

function getUserDataDir() {
  const base = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  return path.join(base, USER_DATA_DIR_NAME);
}

const DEBUG_LOG = path.join(
  process.env.TEMP || process.env.TMP || os.tmpdir(),
  'iota-messenger-exe-c.log'
);
function dlog(msg) {
  try {
    fs.appendFileSync(DEBUG_LOG, new Date().toISOString() + ' ' + msg + '\n');
  } catch (_) {}
}

function isZeroObjectId(v) {
  const s = String(v || '').trim().toLowerCase();
  return !s || /^0x0+$/.test(s);
}

/**
 * .env bleibt in APPDATA erhalten (nicht aus Bundle überschreiben).
 * - Fehlt → kompletter Seed aus iota-messenger .env.example
 * - Vorhanden → nur Edition-Keys + Null-PACKAGE/MAILBOX aus Example nachziehen
 */
function ensureUserData(bundle) {
  const dir = getUserDataDir();
  fs.mkdirSync(dir, { recursive: true });
  const envPath = path.join(dir, '.env');
  const example = path.join(bundle, '.env.example');
  if (!fs.existsSync(example)) return dir;

  if (!fs.existsSync(envPath)) {
    fs.copyFileSync(example, envPath);
    dlog('seeded .env from example → ' + envPath);
    return dir;
  }

  try {
    const exText = fs.readFileSync(example, 'utf8');
    const curText = fs.readFileSync(envPath, 'utf8');
    const parseKv = (text) => {
      const m = new Map();
      for (const line of text.split(/\r?\n/)) {
        const t = line.trim();
        if (!t || t.startsWith('#')) continue;
        const i = t.indexOf('=');
        if (i <= 0) continue;
        m.set(t.slice(0, i).trim(), t.slice(i + 1).trim());
      }
      return m;
    };
    const ex = parseKv(exText);
    const cur = parseKv(curText);
    const forceKeys = [
      'PRODUCT_ID',
      'MESSENGER_EDITION',
      'NEXT_PUBLIC_PRODUCT_ID',
      'UI_VARIANT',
      'ROLE',
      'ENABLE_AUTO_EXECUTE',
    ];
    const patches = [];
    for (const k of forceKeys) {
      if (!ex.has(k)) continue;
      if ((cur.get(k) || '') !== ex.get(k)) patches.push([k, ex.get(k)]);
    }
    for (const k of ['PACKAGE_ID', 'MAILBOX_ID']) {
      if (!ex.has(k)) continue;
      if (isZeroObjectId(cur.get(k)) && !isZeroObjectId(ex.get(k))) {
        patches.push([k, ex.get(k)]);
      }
    }
    if (patches.length) {
      let out = curText.replace(/\s*$/, '');
      for (const [k, v] of patches) {
        const re = new RegExp('^' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '=.*$', 'm');
        if (re.test(out)) out = out.replace(re, k + '=' + v);
        else out += '\n' + k + '=' + v;
      }
      out += '\n';
      fs.writeFileSync(envPath, out, 'utf8');
      dlog('patched .env keys: ' + patches.map((p) => p[0]).join(','));
    }
  } catch (err) {
    dlog('ensureUserData patch skip: ' + (err && err.message ? err.message : String(err)));
  }
  return dir;
}

function resolveNextServer(bundle) {
  const marker = path.join(bundle, 'next-server-relpath.txt');
  if (fs.existsSync(marker)) {
    const rel = fs.readFileSync(marker, 'utf8').trim().replace(/\//g, path.sep);
    const abs = path.join(bundle, rel);
    if (fs.existsSync(abs)) return abs;
  }
  const fallbacks = [
    path.join(bundle, 'next', 'server.js'),
    path.join(bundle, 'next', 'frontend', 'server.js'),
  ];
  for (const f of fallbacks) {
    if (fs.existsSync(f)) return f;
  }
  return null;
}

function canBind(port) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.unref();
    srv.once('error', () => resolve(false));
    srv.listen({ port, host: '127.0.0.1', exclusive: true }, () => {
      srv.close(() => resolve(true));
    });
  });
}

/** 3341/3342 sind auf manchen PCs von Windows (WSL/Hyper-V) gesperrt. Dann das nächste freie Paar. */
async function choosePorts() {
  const pairs = [[UI_PORT, API_PORT]];
  for (let ui = 3351; ui <= 3451; ui += 2) pairs.push([ui, ui + 1]);
  for (let ui = 18431; ui <= 18531; ui += 2) pairs.push([ui, ui + 1]);
  for (const [ui, api] of pairs) {
    if (ui === api) continue;
    if ((await canBind(ui)) && (await canBind(api))) return { ui, api };
  }
  return { ui: UI_PORT, api: API_PORT };
}

function patchTextPorts(file, apiPort) {
  if (!fs.existsSync(file)) return false;
  const text = fs.readFileSync(file, 'utf8');
  const next = text
    .replaceAll('127.0.0.1:3342', '127.0.0.1:' + apiPort)
    .replaceAll('localhost:3342', '127.0.0.1:' + apiPort);
  if (next === text) return false;
  fs.writeFileSync(file, next);
  return true;
}

/** Next-Rewrite auf die API ist beim Build auf :3342 fest. Nur anfassen, wenn der Port sich ändert. */
function retargetApiRewrite(bundle, apiPort) {
  const serverJs = resolveNextServer(bundle);
  const roots = [serverJs ? path.dirname(serverJs) : '', bundle].filter(Boolean);
  const names = new Set(['routes-manifest.json', 'required-server-files.json']);
  let changed = false;
  const walk = (dir, depth) => {
    if (depth > 4) return;
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch (_) {
      return;
    }
    for (const ent of entries) {
      if (ent.name === 'node_modules') continue;
      const p = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(p, depth + 1);
      else if (names.has(ent.name) && patchTextPorts(p, apiPort)) changed = true;
    }
  };
  for (const root of roots) walk(root, 0);
  return changed;
}

function probeUrl(url, timeoutMs) {
  return new Promise((resolve) => {
    const req = http.get(url, { timeout: timeoutMs || 2000 }, (res) => {
      res.resume();
      const code = res.statusCode || 0;
      resolve(code >= 200 && code < 500);
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      try {
        req.destroy();
      } catch (_) {}
      resolve(false);
    });
  });
}

function stopPoll() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

/** SEC.1: CSP Enforce auf Antworten (Baseline, scripts/csp.cjs). */
function installCspEnforce() {
  try {
    session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
      const headers = { ...(details.responseHeaders || {}) }
      headers['Content-Security-Policy'] = [CSP_ENFORCE]
      callback({ responseHeaders: headers })
    })
  } catch (e) {
    console.warn('[exe-c] CSP Enforce:', e && e.message ? e.message : e)
  }
}

function showLoadingWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) return;
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 820,
    title: 'IOTA Messenger',
    backgroundColor: '#020617',
    show: false,
    autoHideMenuBar: true,
    webPreferences: { sandbox: true, contextIsolation: true },
  });
  // about:blank statt data:-HTML — sonst bricht loadURL(UI) ab (ERR_ABORTED) und triggert Reloads
  mainWindow.loadURL('about:blank');
  mainWindow.once('ready-to-show', () => {
    if (mainWindow && !mainWindow.isDestroyed() && !uiCommitted) mainWindow.show();
  });
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

/** Einmalige Navigation zur UI — kein Poll-Reload-Loop. */
function commitUi() {
  if (uiCommitted || uiNavigateInFlight || shuttingDown) return;
  uiNavigateInFlight = true;
  stopPoll();
  // 127.0.0.1, wenn der Check dort antwortet. localhost ist auf manchen PCs nur IPv6 (::1),
  // Next lauscht aber auf 127.0.0.1 — dann wäre die UI oben, die Prüfung aber rot.
  const url = `http://${uiReachableHost}:${UI_PORT}/`;
  if (!mainWindow || mainWindow.isDestroyed()) showLoadingWindow();
  dlog('commitUi → ' + url);
  const win = mainWindow;
  let settled = false;
  const onDone = (ok, detail) => {
    if (settled) return;
    settled = true;
    uiNavigateInFlight = false;
    if (ok) {
      uiCommitted = true;
      dlog('commitUi ok');
      if (win && !win.isDestroyed()) {
        if (!win.isVisible()) win.show();
        win.focus();
      }
    } else {
      dlog('commitUi fail: ' + (detail || ''));
      setTimeout(() => {
        if (!uiCommitted && !shuttingDown && !pollTimer) startReadyPoll();
      }, 1500);
    }
  };
  win.webContents.once('did-finish-load', () => {
    const u = win.webContents.getURL();
    if (u.startsWith('http://127.0.0.1:') || u.startsWith('http://localhost:')) onDone(true);
  });
  win.webContents.once('did-fail-load', (_e, code, desc, _failUrl, isMainFrame) => {
    if (!isMainFrame || code === -3) return; // ERR_ABORTED = Redirect/ersetzt
    onDone(false, code + ' ' + desc);
  });
  win.loadURL(url).catch((err) => {
    const msg = err && err.message ? err.message : String(err);
    // Redirect bricht die Promise ab, Seite lädt trotzdem — did-finish-load entscheidet
    if (/ERR_ABORTED|-3/.test(msg)) {
      dlog('commitUi loadURL aborted (ignore): ' + msg);
      return;
    }
    onDone(false, msg);
  });
}

function killTree(child) {
  if (!child || !child.pid) return;
  if (process.platform === 'win32') {
    try {
      execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } catch (_) {}
  } else {
    try {
      child.kill('SIGTERM');
    } catch (_) {}
  }
}

function sharedEnv() {
  return {
    ...process.env,
    ELECTRON_RUN_AS_NODE: '1',
    ENABLE_UI: 'true',
    UI_VARIANT: 'messenger',
    PRODUCT_ID: 'iota-messenger',
    MESSENGER_EDITION: 'iota-messenger',
    NEXT_PUBLIC_MORG_PRODUCT: 'messenger',
    API_PORT: String(API_PORT),
    UI_PORT: String(UI_PORT),
    PORT: String(UI_PORT),
    HOSTNAME: '127.0.0.1',
    MORGENDROT_API_INTERNAL_URL: `http://127.0.0.1:${API_PORT}`,
    NODE_ENV: 'production',
    NEXT_TELEMETRY_DISABLED: '1',
    VAULT_FILE: path.join(userDataDir, '.morgendrot-vault'),
    MORGENDROT_USER_DATA: userDataDir,
  };
}

function startBackend() {
  const backendRoot = path.join(bundleRoot, 'backend');
  const tsxCli = path.join(backendRoot, 'node_modules', 'tsx', 'dist', 'cli.mjs');
  const entry = path.join(backendRoot, 'src', 'start-with-secrets.ts');
  if (!fs.existsSync(tsxCli) || !fs.existsSync(entry)) {
    throw new Error(
      'Backend-Bundle unvollständig (tsx / start-with-secrets).\nErwartet unter:\n' + backendRoot
    );
  }
  backend = spawn(process.execPath, [tsxCli, entry], {
    cwd: userDataDir,
    env: {
      ...sharedEnv(),
      NODE_PATH: path.join(backendRoot, 'node_modules'),
    },
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  backend.stdout.on('data', (b) => noteFail('api ' + String(b).slice(0, 400)));
  backend.stderr.on('data', (b) => noteFail('api-err ' + String(b).slice(0, 400)));
  backend.on('exit', (code) => {
    noteFail('api exit ' + code);
    if (code) showStartFailed('Die API ist sofort beendet.');
  });
}

function startNext() {
  const serverJs = resolveNextServer(bundleRoot);
  if (!serverJs) {
    throw new Error('Next standalone server.js fehlt im Bundle.');
  }
  nextProc = spawn(process.execPath, [serverJs], {
    cwd: path.dirname(serverJs),
    env: sharedEnv(),
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  nextProc.stdout.on('data', (b) => noteFail('next ' + String(b).slice(0, 400)));
  nextProc.stderr.on('data', (b) => noteFail('next-err ' + String(b).slice(0, 400)));
  nextProc.on('exit', (code) => {
    noteFail('next exit ' + code);
    if (code) showStartFailed('Die Oberfläche ist sofort beendet.');
  });
}

function startReadyPoll() {
  if (pollTimer || uiCommitted || shuttingDown) return;
  let tries = 0;
  pollTimer = setInterval(async () => {
    if (uiCommitted || uiNavigateInFlight || shuttingDown) {
      stopPoll();
      return;
    }
    tries++;
    const uiOnV4 = await probeUrl(`http://127.0.0.1:${UI_PORT}/`, 1200);
    const uiOnLocal = uiOnV4 ? false : await probeUrl(`http://localhost:${UI_PORT}/`, 1200);
    const uiUp = uiOnV4 || uiOnLocal;
    if (uiUp) uiReachableHost = uiOnV4 ? '127.0.0.1' : 'localhost';
    const apiUp =
      (await probeUrl(`http://127.0.0.1:${API_PORT}/api/status`, 1200)) ||
      (await probeUrl(`http://localhost:${API_PORT}/api/status`, 1200));
    if (tries === 1 || tries % 10 === 0) {
      dlog('poll try=' + tries + ' ui=' + uiUp + ' api=' + apiUp);
    }
    if (uiUp && apiUp) {
      stopPoll();
      return commitUi();
    }
    if (tries > 90) {
      showStartFailed('Nach 45 Sekunden keine Antwort. Oft ist localhost nur IPv6, oder der Port ist belegt.');
    }
  }, 500);
}

function stopChildren() {
  shuttingDown = true;
  stopPoll();
  killTree(nextProc);
  nextProc = null;
  killTree(backend);
  backend = null;
}

userDataDir = getUserDataDir();
try {
  fs.mkdirSync(userDataDir, { recursive: true });
  app.setPath('userData', userDataDir);
} catch (_) {}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
  app.whenReady().then(async () => {
    installCspEnforce();
    bundleRoot = getBundleRoot();
    if (!fs.existsSync(bundleRoot)) {
      dialog.showErrorBox('IOTA Messenger', 'Bundle fehlt:\n' + bundleRoot);
      return app.quit();
    }
    try {
      userDataDir = ensureUserData(bundleRoot);
    } catch (err) {
      dialog.showErrorBox(
        'IOTA Messenger',
        'Nutzerdaten-Ordner fehlgeschlagen:\n' + (err && err.message ? err.message : String(err))
      );
      return app.quit();
    }
    const ports = await choosePorts();
    UI_PORT = ports.ui;
    API_PORT = ports.api;
    if (ports.ui !== 3341 || ports.api !== 3342) {
      dlog('ports moved ui=' + ports.ui + ' api=' + ports.api);
      let patched = false;
      try {
        patched = retargetApiRewrite(bundleRoot, ports.api);
      } catch (err) {
        dlog('rewrite patch failed: ' + (err && err.message ? err.message : String(err)));
      }
      try {
        const envPath = path.join(userDataDir, '.env');
        if (fs.existsSync(envPath)) {
          let text = fs.readFileSync(envPath, 'utf8');
          for (const [k, v] of [
            ['API_PORT', String(ports.api)],
            ['UI_PORT', String(ports.ui)],
          ]) {
            const re = new RegExp('^' + k + '=.*$', 'm');
            if (re.test(text)) text = text.replace(re, k + '=' + v);
            else text += '\n' + k + '=' + v;
          }
          fs.writeFileSync(envPath, text);
        }
      } catch (err) {
        dlog('env port pin failed: ' + (err && err.message ? err.message : String(err)));
      }
      if (!patched) {
        dialog.showErrorBox(
          'IOTA Messenger',
          'Die Ports 3341 und 3342 sind auf diesem PC blockiert (häufig Windows, WSL oder Hyper-V), und ein Ausweich-Port ließ sich nicht eintragen.\nLog: ' +
            DEBUG_LOG
        );
        return app.quit();
      }
    }
    dlog('ready bundle=' + bundleRoot + ' userData=' + userDataDir + ' ui=' + UI_PORT + ' api=' + API_PORT);
    showLoadingWindow();
    try {
      startBackend();
      startNext();
    } catch (err) {
      dialog.showErrorBox('IOTA Messenger', err && err.message ? err.message : String(err));
      return app.quit();
    }
    startReadyPoll();
  });
  app.on('window-all-closed', () => {
    stopChildren();
    app.quit();
  });
  app.on('before-quit', () => {
    stopChildren();
  });
}
