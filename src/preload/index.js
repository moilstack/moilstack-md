const { contextBridge, ipcRenderer } = require('electron')

/**
 * Expose safe APIs to the renderer via contextBridge.
 * The renderer accesses these as window.electronAPI.*
 *
 * Only expose what the renderer strictly needs — never expose
 * raw ipcRenderer.on/send to avoid prototype-pollution attacks.
 */
contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  translucent: process.argv.includes('--moil-translucent'),
  setAppearance: (dark) => ipcRenderer.send('theme:set-appearance', !!dark),
  appVersion: require('electron').ipcRenderer.sendSync('app:get-version'),

  // This (or another) version's section of CHANGELOG.md → { ok, version, notes } | { ok: false, error }
  getReleaseNotes: (version) => ipcRenderer.invoke('app:get-release-notes', version),

  // Open a native folder-picker dialog
  openFolder: () => ipcRenderer.invoke('folder:open'),

  // Open a native single-file picker (Markdown files only)
  openFile: () => ipcRenderer.invoke('file:open'),

  // Read the folder tree (folders + .md files, max 4 sub-levels)
  // options: { rootOnly?: boolean, withMeta?: boolean }
  readFolder: (folderPath, options) => ipcRenderer.invoke('folder:read', folderPath, options),

  // Create a new sub-folder inside an existing directory
  createFolder: (parentPath, folderName) =>
    ipcRenderer.invoke('folder:create', parentPath, folderName),

  // Rename a folder in place → { ok, newPath } | { ok: false, error }
  renameFolder: (folderPath, newName) => ipcRenderer.invoke('folder:rename', folderPath, newName),

  // Move a folder and everything in it to a new path (never overwrites)
  moveFolder: (oldPath, newPath) => ipcRenderer.invoke('folder:move', oldPath, newPath),

  // Whether a folder is empty on disk (any file type counts) → { empty } | { error }
  isFolderEmpty: (folderPath) => ipcRenderer.invoke('folder:is-empty', folderPath),

  // Move a folder to the Recycle Bin only if it is empty on disk
  trashEmptyFolder: (folderPath) => ipcRenderer.invoke('folder:trash-empty', folderPath),

  // Read the content of a file
  readFile: (filePath) => ipcRenderer.invoke('file:read', filePath),

  // Read a binary file as base64 (used by PDF export to embed local images)
  readFileBase64: (filePath) => ipcRenderer.invoke('file:read-base64', filePath),

  // Write content to a file
  writeFile: (filePath, content) => ipcRenderer.invoke('file:write', filePath, content),

  // Export rendered HTML as a PDF via the native save dialog
  exportPdf: (html, filename) => ipcRenderer.invoke('file:export-pdf', { html, filename }),

  // Prompt for a filename/location via native Save dialog and create a new Markdown file on disk
  newFile: (suggestedName, folderPath) => ipcRenderer.invoke('file:new', suggestedName, folderPath),

  // Create a new .md file directly inside an already-selected folder (no Save dialog)
  newFileInFolder: (folderPath, fileName) =>
    ipcRenderer.invoke('file:new-in-folder', folderPath, fileName),

  // Move a file into a different folder (same filename, new directory)
  moveFile: (filePath, targetFolderPath) =>
    ipcRenderer.invoke('file:move', filePath, targetFolderPath),

  // Read only the start of a file (for content-based rename suggestions)
  readFileHead: (filePath, maxBytes) => ipcRenderer.invoke('file:read-head', filePath, maxBytes),

  // Rename a file on disk
  renameFile: (oldPath, newName) =>
    ipcRenderer.invoke('file:rename', oldPath, newName),

  // Move a file to the OS Recycle Bin
  trashFile: (filePath) => ipcRenderer.invoke('file:trash', filePath),

  // Reveal a file in the OS file manager (Explorer on Windows)
  showInExplorer: (filePath) =>
    ipcRenderer.invoke('file:show-in-explorer', filePath),

  // Write a backup snapshot before a file is overwritten (AI edit, save, or autosave).
  // Saved to <userData>/backups/<folderName>-<hash>/  (last 10 per file)
  writeBackup: (filePath, content) =>
    ipcRenderer.invoke('backup:write', { filePath, content }),

  // List/read stored backup snapshots for a file (Version History modal).
  listBackups: (filePath)   => ipcRenderer.invoke('backup:list', { filePath }),
  readBackup:  (backupPath) => ipcRenderer.invoke('backup:read', { backupPath }),

  // ── Untitled-buffer draft ──────────────────────────────────────────
  // Single file at <userData>/backups/untitled-draft.md — not localStorage.
  // ── Scratchpad notes: <userData>/backups/scratch-notes.json ─────────
  notes: {
    read:  ()      => ipcRenderer.invoke('notes:read'),
    write: (notes) => ipcRenderer.invoke('notes:write', notes),
  },

  draft: {
    read:  ()        => ipcRenderer.invoke('draft:read'),
    write: (content) => ipcRenderer.invoke('draft:write', { content }),
    clear: ()        => ipcRenderer.invoke('draft:clear'),
  },

  // ── Pinned Files ────────────────────────────────────────────────────
  // Stored in <userData>/pinned-files.json — no localStorage, no size limit.
  pins: {
    get:          (folderPath)           => ipcRenderer.invoke('pins:get',           { folderPath }),
    toggle:       (folderPath, filePath) => ipcRenderer.invoke('pins:toggle',        { folderPath, filePath }),
    removeFolder: (folderPath)           => ipcRenderer.invoke('pins:remove-folder', { folderPath }),
  },

  // ── File Labels ─────────────────────────────────────────────────────
  // Stored in <userData>/file-labels.json — { [filePath]: { text, color } }
  labels: {
    get: ()                      => ipcRenderer.invoke('labels:get'),
    set: (filePath, label)       => ipcRenderer.invoke('labels:set', { filePath, label }),
  },

  // ── AI Config CRUD ──────────────────────────────────────────────────
  aiConfig: {
    list:       ()     => ipcRenderer.invoke('ai-config:list'),
    create:     (data) => ipcRenderer.invoke('ai-config:create', data),
    update:     (data) => ipcRenderer.invoke('ai-config:update', data),
    delete:     (id)   => ipcRenderer.invoke('ai-config:delete', id),
    setDefault: (id)   => ipcRenderer.invoke('ai-config:set-default', id),
  },

  // ── Ollama ──────────────────────────────────────────────────────────
  ollama: {
    listModels: (host) => ipcRenderer.invoke('ollama:list-models', { host }),
  },

  // Fired once, a few seconds after launch, if a newer GitHub release exists.
  onReleaseAvailable: (cb) => ipcRenderer.on('release:available', (_e, info) => cb(info)),

  // ── AI Streaming ─────────────────────────────────────────────────────
  // Fire the AI request (Ollama or API backend)
  askAI: (payload) => ipcRenderer.invoke('ai:ask', payload),

  // Background AI request — resolves with { text } or { error }; uses no
  // shared listeners, so it never disturbs a chat stream in progress
  completeAI: (payload) => ipcRenderer.invoke('ai:complete', payload),

  // Register one-way event listeners for streaming tokens
  onAIToken: (cb) => ipcRenderer.on('ai:token', (_e, token) => cb(token)),
  onAIDone:  (cb) => ipcRenderer.on('ai:done',  (_e, data)  => cb(data)),
  onAIError: (cb) => ipcRenderer.on('ai:error', (_e, msg)   => cb(msg)),

  // Remove all streaming listeners — call before each new request to prevent
  // listener accumulation across multiple sendMessage() calls
  removeAIListeners: () => {
    ipcRenderer.removeAllListeners('ai:token')
    ipcRenderer.removeAllListeners('ai:done')
    ipcRenderer.removeAllListeners('ai:error')
  },

  // ── Window close guard ──────────────────────────────────────────────────
  // Called by the main process when the user chose "Save" in the unsaved-
  // changes dialog.  The renderer should save then call window.close().
  onSaveAndClose:    (cb) => ipcRenderer.on('app:save-and-close',    () => cb()),
  onDiscardAndClose: (cb) => ipcRenderer.on('app:discard-and-close', () => cb()),

  // ── OS file open ────────────────────────────────────────────────────────
  // Called by the main process when a .md file is opened from Finder or
  // Windows Explorer while this window is open.
  onOpenFileFromOS: (cb) =>
    ipcRenderer.on('file:open-from-os', (_event, filePath) => cb(filePath)),

  // ── OS folder open ──────────────────────────────────────────────────────
  // Called when the app is launched with --folder=<path> (e.g. from the
  // taskbar jump list "Recent" category).
  onOpenFolderFromOS: (cb) =>
    ipcRenderer.on('folder:open-from-os', (_event, folderPath) => cb(folderPath)),

  // ── New window ──────────────────────────────────────────────────────────
  // Ask the main process to open a new BrowserWindow instantly (no new
  // process — the existing Electron runtime creates the window directly).
  newWindow: () => ipcRenderer.invoke('app:new-window'),

  // Open a specific file in a brand-new window. The file path is passed as
  // a URL query param so the renderer can skip folder restoration
  // synchronously during DOMContentLoaded (no flash).
  openInNewWindow: (filePath) =>
    ipcRenderer.invoke('app:new-window', { filePath }),

  // Search filenames and content within the active folder
  searchFiles: (folderPath, query) =>
    ipcRenderer.invoke('search:files', { folderPath, query }),

  // Search filenames and content across an explicit list of files (used in
  // Custom/no-folder Explorer mode, where there is no folder tree to search)
  searchRecentFiles: (filePaths, query) =>
    ipcRenderer.invoke('search:recent-files', { filePaths, query }),

  // Open a URL in the default OS browser (http/https only)
  openExternal: (url) => ipcRenderer.invoke('shell:open-external', url),

  // Ask the user to Save / Discard / Cancel before an in-app action would discard unsaved changes
  confirmUnsaved: () => ipcRenderer.invoke('dialog:confirm-unsaved'),

  // ── Custom title-bar window controls ──────────────────────────────────────
  window: {
    minimize:          () => ipcRenderer.send('window:minimize'),
    focus:             () => ipcRenderer.send('window:focus'),
    toggleMaximize:    () => ipcRenderer.send('window:maximize'),
    close:             () => ipcRenderer.send('window:close'),
    isMaximized:       () => ipcRenderer.invoke('window:is-maximized'),
    onMaximizedChange: (cb) => ipcRenderer.on('window:maximized-change', (_e, isMax) => cb(isMax)),
  },

  // Tells the main process that startup UI work (theme, sidebar state,
  // folder listing) has finished, so the window can be shown without a
  // flash of half-initialised content. See main/index.js createWindow().
  notifyReady: () => ipcRenderer.send('renderer:ready'),

})
