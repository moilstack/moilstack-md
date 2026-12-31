const { app, BrowserWindow, Menu, dialog, ipcMain, protocol, net, screen, nativeTheme } = require('electron')
const path = require('path')
const fs   = require('fs')
const os   = require('os')

// Translucent sidebar: native vibrancy on macOS, Mica on Windows 11 22H2+
// (build 22621, the first build where backgroundMaterial works on frameless
// windows). Everything else keeps the solid sidebar.
const TRANSLUCENT = process.platform === 'darwin' ||
  (process.platform === 'win32' && Number(os.release().split('.')[2]) >= 22621)
const { registerIpcHandlers, updateJumpList, seedDefaultModels } = require('./ipc')
const { startReleaseCheck } = require('./releaseCheck')

// ── Window state persistence ───────────────────────────────────────────────
// Stored in <userData>/window-state.json so it survives app restarts.
// Reads happen synchronously at startup (before the event loop is busy).

function _winStatePath() {
  return path.join(app.getPath('userData'), 'window-state.json')
}

function loadWindowState() {
  try {
    const raw = fs.readFileSync(_winStatePath(), 'utf8')
    const { width, height } = JSON.parse(raw)
    if (Number.isInteger(width) && width > 200 &&
        Number.isInteger(height) && height > 100) {
      return { width, height }
    }
  } catch { /* first run or corrupt file — fall through to defaults */ }
  return { width: 1280, height: 800 }
}

function saveWindowState(win) {
  if (win.isMaximized() || win.isMinimized()) return
  const { width, height } = win.getBounds()
  try { fs.writeFileSync(_winStatePath(), JSON.stringify({ width, height }), 'utf8') }
  catch { /* ignore write errors */ }
}

// ── Windows App User Model ID ──────────────────────────────────────────────
// Must be set before any window is created. Tells Windows to group taskbar
// buttons under this ID (not the generic "Electron" label) and is required
// for jump lists and notifications to work correctly.
app.setAppUserModelId('com.moilstack.markdown')

// ── Separate dev vs production userData ───────────────────────────────────
// In development, Electron uses the same userData path as the installed app
// (%APPDATA%\MoilStack .md). Appending '-dev' keeps configs isolated so
// development data never leaks into the production install and vice versa.
if (!app.isPackaged) {
  app.setPath('userData', app.getPath('userData') + '-dev')
}

// ── Single-instance lock ───────────────────────────────────────────────────
// Only ONE Electron process runs at a time. When a second launch is attempted
// (e.g. "New Instance" from the jump list, or double-clicking a .md file),
// the second process hands its argv to the first and exits immediately.
// The first process then opens a new BrowserWindow — much faster than a full
// cold start because the runtime is already loaded.
const gotLock = app.requestSingleInstanceLock()

if (!gotLock) {
  app.quit()
} else {

  // ── Helpers ────────────────────────────────────────────────────────────────

  /**
   * Parse launch arguments and return { filePath, folderPath }.
   *
   * Recognised forms:
   *   path/to/file.md          → filePath
   *   --folder="path/to/dir"   → folderPath  (launched from jump list recent)
   *
   * @param   {string[]} argv
   * @returns {{ filePath: string|null, folderPath: string|null }}
   */
  function getArgsFromArgv(argv) {
    let filePath = null, folderPath = null
    for (const arg of argv.slice(1)) {
      if (arg.startsWith('--folder=')) {
        folderPath = arg.slice('--folder='.length).replace(/^"|"$/g, '')
      } else if (!arg.startsWith('-') && /\.(md|markdown|txt)$/i.test(arg)) {
        filePath = arg
      }
    }
    return { filePath, folderPath }
  }

  // ── Window factory ──────────────────────────────────────────────────────────

  /**
   * Create a new BrowserWindow.
   * @param {{ filePath?: string, folderPath?: string }} [args]
   */
  function createWindow(args = {}) {
    // If there's an existing window, cascade the new one 40 px down-right so
    // it's immediately obvious it's a separate window and not the same one.
    // The first window restores the saved size. Later ones (a file opened
    // from Finder/Explorer, New Window) copy the size of the window they
    // cascade from — its normal size if it's maximized or full screen.
    let x, y
    let { width, height } = loadWindowState()
    const allWins = BrowserWindow.getAllWindows()
    const src = BrowserWindow.getFocusedWindow() || allWins[allWins.length - 1]
    if (src) {
      const b = src.getNormalBounds()
      ;({ width, height } = b)
      x = b.x + 40
      y = b.y + 40
      // Keep the cascaded window on the same screen: start over at its
      // top-left when the offset would push it past the edge.
      const area = screen.getDisplayMatching(b).workArea
      width  = Math.min(width,  area.width)
      height = Math.min(height, area.height)
      if (x + width > area.x + area.width)  x = area.x
      if (y + height > area.y + area.height) y = area.y
    }

    const win = new BrowserWindow({
      width,
      height,
      ...(x !== undefined ? { x, y } : {}),
      title: 'MoilStack .md',
      icon: path.join(__dirname, '..', 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
      // macOS keeps its native traffic-light controls (hiddenInset draws
      // them inset over our custom title bar); other platforms stay fully
      // frameless and use the custom min/max/close buttons instead.
      ...(process.platform === 'darwin'
        ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 14, y: 19 } }
        : { frame: false }),
      // Matches the dark theme's --bg so there's no white flash before the
      // page paints. The window itself stays hidden until the renderer
      // reports it has finished its startup UI work (see 'renderer:ready'
      // in ipc.js) — 'ready-to-show' alone only guarantees a first paint,
      // not that theme/sidebar-state/folder-listing JS has run, so relying
      // on it left a brief flash of half-initialised UI.
      backgroundColor: TRANSLUCENT ? '#00000000' : (nativeTheme.shouldUseDarkColors ? '#282c34' : '#ffffff'),
      ...(process.platform === 'darwin' ? { vibrancy: 'sidebar', visualEffectState: 'followWindow' } : {}),
      ...(TRANSLUCENT && process.platform === 'win32' ? { backgroundMaterial: 'mica' } : {}),
      show: false,
      webPreferences: {
        preload: path.join(__dirname, '..', 'preload', 'index.js'),
        contextIsolation: true,
        nodeIntegration: false,
        additionalArguments: TRANSLUCENT ? ['--moil-translucent'] : [],
      },
    })

    // Safety net: if the renderer never sends 'renderer:ready' (e.g. a
    // startup script error), show the window anyway so it isn't stuck hidden.
    win.once('ready-to-show', () => {
      setTimeout(() => {
        if (!win.isDestroyed() && !win.isVisible()) win.show()
      }, 2000)
    })

    // Forward maximize/unmaximize events so the renderer can update the button icon
    win.on('maximize',   () => win.webContents.send('window:maximized-change', true))
    win.on('unmaximize', () => win.webContents.send('window:maximized-change', false))

    // ── Persist window size on resize (debounced, first window only) ─────
    if (allWins.length === 0) {
      let _resizeTimer = null
      win.on('resize', () => {
        clearTimeout(_resizeTimer)
        _resizeTimer = setTimeout(() => saveWindowState(win), 500)
      })
    }

    // Deny all attempts to open new windows from within the renderer
    // (target="_blank" links, window.open calls). Links are handled by the
    // preview click handler which routes http/https to shell.openExternal.
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

    // Always embed the file path as a URL query param so the renderer can read
    // it synchronously during DOMContentLoaded and skip its usual launch screen.
    // The folder open case still uses IPC because there is no equivalent query
    // param path for it.
    const htmlPath = path.join(__dirname, '..', 'renderer', 'index.html')
    if (args.filePath) {
      win.loadFile(htmlPath, { query: { openFile: args.filePath } })
    } else {
      win.loadFile(htmlPath)
    }

    // ── Unsaved-changes guard ─────────────────────────────────────────────
    // Button indices:  0 = Save   1 = Discard   2 = Cancel
    // In will-prevent-unload, event.preventDefault() means "ignore the
    // renderer's beforeunload and close anyway" — so it must only be called
    // for Discard, and synchronously (hence showMessageBoxSync). Calling it
    // up front closed the window while the dialog was still appearing.
    win.webContents.on('will-prevent-unload', (event) => {
      const response = dialog.showMessageBoxSync(win, {
        type:      'warning',
        buttons:   ['Save', 'Discard changes', 'Cancel'],
        defaultId: 0,
        cancelId:  2,
        title:     'Unsaved changes',
        message:   'You have unsaved changes.',
        detail:    'Save before closing, or discard and lose your work?',
      })
      if (response === 0) {
        // Keep the window open; the renderer saves, then closes itself.
        win.webContents.send('app:save-and-close')
      } else if (response === 1) {
        event.preventDefault() // let the close go ahead
      }
      // response === 2 (Cancel): do nothing → window stays open
    })

    // ── Send startup folder once the renderer is ready ───────────────────
    // (file opens are handled via query param above — no IPC needed)
    if (args.folderPath) {
      win.webContents.once('did-finish-load', () => {
        win.webContents.send('folder:open-from-os', args.folderPath)
      })
    }

    return win
  }

  // ── Files opened from Finder / Explorer ─────────────────────────────────────
  // Handed to the window used last; its renderer opens the file there, or asks
  // for a new window, depending on Settings → "Open files from Finder / Explorer".
  let _lastWin = null
  app.on('browser-window-focus', (_e, win) => { _lastWin = win })

  function openFileFromOS(filePath) {
    const wins = BrowserWindow.getAllWindows()
    const win  = wins.includes(_lastWin) ? _lastWin : wins[wins.length - 1]
    if (!win) { createWindow({ filePath }); return }
    const send = () => win.webContents.send('file:open-from-os', filePath)
    if (win.webContents.isLoading()) win.webContents.once('did-finish-load', send)
    else send()
  }

  // ── Second-instance handler ─────────────────────────────────────────────────
  // Fires on THIS (already-running) process when any new launch is attempted.
  // A file goes to the open window (see above); anything else ("New Instance",
  // a jump list folder) gets a fresh BrowserWindow — near-instant because the
  // Electron runtime is already loaded.
  app.on('second-instance', (_event, argv) => {
    const args = getArgsFromArgv(argv)
    if (args.filePath && !args.folderPath) openFileFromOS(args.filePath)
    else createWindow(args)
  })

  // ── macOS: files opened from Finder ─────────────────────────────────────────
  // On macOS, "Open With" / double-click doesn't put the file in argv like
  // Windows does — the app gets an 'open-file' event instead, which can fire
  // before the app is ready (cold start) or any time after (already running).
  let _appReady = false
  const _pendingOpenFiles = []   // files opened before the first window exists

  app.on('open-file', (event, filePath) => {
    event.preventDefault()
    if (!_appReady) { _pendingOpenFiles.push(filePath); return }
    openFileFromOS(filePath)
  })

  // ── App lifecycle ───────────────────────────────────────────────────────────

  app.whenReady().then(async () => {
    // Serve local filesystem files via local-file:// so the renderer can load
    // images from arbitrary paths without being blocked by web security.
    // URL format: local-file:///D:/path/to/image.png
    protocol.handle('local-file', (request) => {
      const { pathname } = new URL(request.url)
      return net.fetch('file://' + pathname)
    })

    Menu.setApplicationMenu(null)
    registerIpcHandlers()

    // First-run only: populate a starter set of AI models so the renderer's
    // first ai-config:list call (on window load) doesn't see an empty list.
    await seedDefaultModels()

    // IPC: open a new window from the renderer (hamburger "New Instance" button,
    //      or "Open in New Window" from the file context menu).
    // Accepts an optional args object: { filePath?, folderPath? }
    ipcMain.handle('app:new-window', (_e, args) => { createWindow(args || {}) })

    // First window — pass any file/folder from the CLI args, or the first file
    // Finder asked us to open while we were starting up (macOS)
    const startArgs = getArgsFromArgv(process.argv)
    if (!startArgs.filePath && _pendingOpenFiles.length) startArgs.filePath = _pendingOpenFiles.shift()
    createWindow(startArgs)
    // Any further files opened at the same time
    for (const filePath of _pendingOpenFiles.splice(0)) openFileFromOS(filePath)
    _appReady = true

    startReleaseCheck()

    app.on('activate', () => {
      // macOS: re-create a window when dock icon is clicked and no windows exist
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
