// Locate puppeteer-core and a Chrome/Edge binary without downloading Chromium.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';

const HYPERFRAMES_CANDIDATES = [
  process.env.HYPERFRAMES_HOME && path.join(process.env.HYPERFRAMES_HOME, 'node_modules', 'hyperframes'),
  process.env.APPDATA && path.join(process.env.APPDATA, 'npm', 'node_modules', 'hyperframes'),
  process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'npm', 'node_modules', 'hyperframes'),
  '/usr/lib/node_modules/hyperframes',
  '/usr/local/lib/node_modules/hyperframes'
].filter(Boolean);

function hyperframesRootFromPath() {
  try {
    const cmd = process.platform === 'win32' ? 'where' : 'which';
    const out = execFileSync(cmd, ['hyperframes'], { encoding: 'utf8', stdio: 'pipe' }).split(/\r?\n/)[0].trim();
    if (!out) return null;
    const root = path.join(path.dirname(out), 'node_modules', 'hyperframes');
    return fs.existsSync(root) ? root : null;
  } catch { return null; }
}

export function loadPuppeteer() {
  const roots = [...HYPERFRAMES_CANDIDATES, hyperframesRootFromPath()].filter(Boolean);
  for (const root of roots) {
    try {
      const req = createRequire(path.join(root, 'package.json'));
      const p = req('puppeteer-core');
      if (p && typeof p.launch === 'function') return p;
    } catch { /* next */ }
  }
  try { return createRequire(import.meta.url)('puppeteer-core'); } catch { /* next */ }
  throw new Error('puppeteer-core 未找到。安装：npm i -g hyperframes，或 npm i puppeteer-core');
}

export function chromePath() {
  const direct = [process.env.CHROME_PATH, process.env.PUPPETEER_EXECUTABLE_PATH].filter(Boolean);
  for (const p of direct) if (fs.existsSync(p)) return p;
  const fixed = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ];
  for (const p of fixed) if (fs.existsSync(p)) return p;
  const bases = [
    process.env.PUPPETEER_CACHE_DIR,
    process.env.USERPROFILE && path.join(process.env.USERPROFILE, '.cache', 'puppeteer', 'chrome'),
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'hyperframes', 'chrome')
  ].filter(Boolean);
  for (const base of bases) {
    if (!fs.existsSync(base)) continue;
    for (const v of fs.readdirSync(base)) {
      for (const parts of [['chrome-win64','chrome.exe'],['chrome-linux64','chrome'],['chrome-mac-x64','Google Chrome for Testing.app','Contents','MacOS','Google Chrome for Testing']]) {
        const exe = path.join(base, v, ...parts);
        if (fs.existsSync(exe)) return exe;
      }
    }
  }
  return null;
}

export const LAUNCH_ARGS = [
  '--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars','--force-device-scale-factor=1',
  '--disable-extensions','--disable-notifications','--force-color-profile=srgb',
  '--disable-background-timer-throttling','--disable-renderer-backgrounding','--allow-file-access-from-files',
  '--disable-features=Translate,TranslateUI','--lang=zh-CN'
];

export async function launch() {
  const puppeteer = loadPuppeteer();
  return puppeteer.launch({ headless: true, executablePath: chromePath() || undefined, args: LAUNCH_ARGS });
}
