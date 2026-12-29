import { join } from 'node:path'
import { BrowserWindow, shell } from 'electron'
import icon from './assets/icon.png?asset'

const isMac = process.platform === 'darwin'

const INITIAL_BACKGROUND = '#f2f3f7'
const INITIAL_SYMBOL = '#171a21'
const TITLEBAR_HEIGHT = 44

function isSafeExternalUrl(url: string): boolean {
  return /^https?:\/\//i.test(url)
}

function loadRenderer(window: BrowserWindow): void {
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (devUrl) {
    void window.loadURL(devUrl)
  } else {
    void window.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

export function createMainWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1000,
    minHeight: 660,
    show: false,
    backgroundColor: INITIAL_BACKGROUND,
    title: 'Kanban',
    icon,
    titleBarStyle: 'hidden',
    ...(isMac
      ? { trafficLightPosition: { x: 16, y: 15 } }
      : {
          titleBarOverlay: {
            color: INITIAL_BACKGROUND,
            symbolColor: INITIAL_SYMBOL,
            height: TITLEBAR_HEIGHT
          }
        }),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  window.once('ready-to-show', () => window.show())

  // Never open new Electron windows: external links go to the system browser.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })

  // Only the dev server or the bundled renderer may be loaded in the window.
  window.webContents.on('will-navigate', (event, url) => {
    const devUrl = process.env['ELECTRON_RENDERER_URL']
    if (devUrl && url.startsWith(devUrl)) return
    event.preventDefault()
    if (isSafeExternalUrl(url)) void shell.openExternal(url)
  })

  loadRenderer(window)

  if (process.env['ELECTRON_RENDERER_URL']) {
    window.webContents.openDevTools()
  }

  return window
}
