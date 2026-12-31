/**
 * index.js — Renderer entry point: shared state, orchestration, and init.
 *
 * All feature modules are loaded before this file (see index.html script order).
 * Using `var` for shared state so modules can resolve these as globals at call time.
 */

/* ── Shared state (globals accessible by all modules) ─────────────── */

// jshint ignore:start
var currentFile    = { name: 'untitled.md', path: null };
var mdEditor       = document.getElementById('mdEditor');
var previewContent = document.getElementById('previewContent');
var currentMode    = 'edit';
// jshint ignore:end

/* ── Edit / Preview mode toggle ───────────────────────────────────── */

const toggleEditBtn    = document.getElementById('editBtn');
const togglePreviewBtn = document.getElementById('previewBtn');
const toggleSplitBtn   = document.getElementById('splitBtn');

function setMode(mode) {
  currentMode = mode;
  const editorPane  = document.getElementById('editorPane');
  const previewPane = document.getElementById('previewPane');
  const editorArea  = document.getElementById('editorArea');

  editorArea.setAttribute('data-view', mode);
  toggleEditBtn.classList.toggle('active',    mode === 'edit');
  togglePreviewBtn.classList.toggle('active', mode === 'preview');
  toggleSplitBtn.classList.toggle('active',   mode === 'split');

  if (mode === 'edit') {
    editorPane.classList.remove('hidden');
    previewPane.classList.add('hidden');
    if (mdEditor) {
      mdEditor.focus();
      requestAnimationFrame(() => {
        mdEditor.scrollTop = 0;
        mdEditor.setSelectionRange(0, 0);
      });
    }
  } else if (mode === 'split') {
    editorPane.classList.remove('hidden');
    previewPane.classList.remove('hidden');
    EditorCore.renderMarkdown();
    if (mdEditor) mdEditor.focus();
  } else {
    editorPane.classList.add('hidden');
    previewPane.classList.remove('hidden');
    EditorCore.renderMarkdown();
  }
}

if (toggleEditBtn)    toggleEditBtn.addEventListener('click',    () => setMode('edit'));
if (togglePreviewBtn) togglePreviewBtn.addEventListener('click', () => setMode('preview'));
if (toggleSplitBtn)   toggleSplitBtn.addEventListener('click',   () => setMode('split'));

/* ── Focus mode: hide left sidebar, force Split view ────────────────── */

const focusModeBtn = document.getElementById('btn-focus-split');
// Snapshot of what to restore on exit — null while not in focus mode.
let _focusModeRestore = null;

function toggleFocusMode() {
  if (!_focusModeRestore) {
    const explorerVisible = !document.querySelector('.left-sidebar')?.classList.contains('left-sidebar--hidden');

    _focusModeRestore = { explorerVisible, prevMode: currentMode };

    SidebarManager.setExplorerVisible(false, false);
    setMode('split');

    focusModeBtn?.classList.add('icon-btn--active');
    focusModeBtn?.setAttribute('aria-pressed', 'true');
  } else {
    const { explorerVisible, prevMode } = _focusModeRestore;

    SidebarManager.setExplorerVisible(explorerVisible, false);
    setMode(prevMode);

    _focusModeRestore = null;
    focusModeBtn?.classList.remove('icon-btn--active');
    focusModeBtn?.setAttribute('aria-pressed', 'false');
  }
}

if (focusModeBtn) focusModeBtn.addEventListener('click', () => toggleFocusMode());

/* ── Status bar / file selection ──────────────────────────────────── */

/**
 * Mark a file as active: update sidebar highlight, currentFile, status bar,
 * and AI context label.
 */
function selectFile(el, filePath, lines, chars) {
  if (typeof FolderLists !== 'undefined') FolderLists.onFileSelected(filePath);
  document.querySelectorAll('.file-item.active').forEach(f => f.classList.remove('active'));
  if (el) el.classList.add('active');

  const name = filePath.split(/[\\/]/).pop() || filePath;
  currentFile = { name, path: filePath };
  // After currentFile changes, so the Scratchpad note bar sees a real file and hides
  if (typeof ScratchNotes !== 'undefined') ScratchNotes.close();

  StatusBar.updateFilename(name);
  StatusBar.updateStats(lines, chars);
  StatusBar.updateChatContextFile(name);
}

/* ── File open: OS / path-based ───────────────────────────────────── */

/**
 * Open a .md file from an absolute path (OS double-click or second-instance forward).
 * Switches the sidebar folder when needed, highlights the file, resets the chat.
 * `fromOS` (opened from Finder / Explorer) keeps the sidebar's folder as it is
 * and lists the file first in Recent Files instead.
 */
async function openFileByPath(filePath, { fromOS = false } = {}) {
  if (!filePath) return;

  const saved = await SaveManager.silentSave();
  if (!saved) {
    StatusBar.showToast('Could not save current file — please check disk space or permissions.');
    return;
  }

  const lastSep    = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'));
  const folderPath = lastSep > 0 ? filePath.substring(0, lastSep) : '';
  const currentFolder = sessionStorage.getItem('lastFolder');

  const insideCurrent = currentFolder && (
    filePath.startsWith(currentFolder + '/') ||
    filePath.startsWith(currentFolder + '\\')
  );
  if (folderPath && !insideCurrent && !fromOS) {
    await FileTreeManager.setActiveFolder(folderPath);
  }

  const result = await window.electronAPI?.readFile(filePath);
  if (!result) {
    console.warn('[openFileByPath] could not read file:', filePath);
    if (fromOS) StatusBar.showToast('Could not open the file.');
    return;
  }
  const content = result.content ?? '';

  if (mdEditor) {
    mdEditor.value     = content;
    mdEditor.scrollTop = 0;
    mdEditor.setSelectionRange(0, 0);
    const gutter = document.getElementById('line-numbers');
    if (gutter) gutter.scrollTop = 0;
    EditorCore.updateHighlight();
    EditorCore.triggerUpdate();
  }
  SaveManager.markClean();

  // Expand any collapsed ancestor folders so the file is visible in the tree
  if (currentFolder && insideCurrent) {
    const sep      = filePath.includes('\\') ? '\\' : '/';
    const relative = filePath.slice(currentFolder.length).replace(/^[/\\]/, '');
    const parts    = relative.split(/[/\\]/);
    parts.pop(); // strip filename
    let anyExpanded = false;
    let cursor = currentFolder;
    for (const part of parts) {
      cursor += sep + part;
      if (StorageManager.isFolderCollapsed(cursor)) {
        StorageManager.expandFolder(cursor);
        anyExpanded = true;
      }
    }
    if (anyExpanded) await FileTreeManager.renderFileTree();
  }

  const list = document.getElementById('file-list');
  let matchedItem = null;
  if (list) {
    for (const item of list.querySelectorAll('.file-item')) {
      const isMatch = item.dataset.path === filePath;
      item.classList.toggle('active', isMatch);
      if (isMatch) { matchedItem = item; item.scrollIntoView({ block: 'nearest' }); }
    }
  }

  const lines = content.split('\n').length;
  selectFile(matchedItem, filePath, lines, content.length);
  // Not added to Recent Files by default — openFileByPath is shared by
  // search results and in-document link clicks too. Only true "opened from
  // outside the app" callers (Finder / Windows Explorer) pass fromOS.
  if (fromOS) {
    const name = filePath.split(/[\\/]/).pop() || filePath;
    StorageManager.removeRecentItem(filePath);   // re-add at the top, right below Scratchpad
    StorageManager.addRecentItem('file', filePath, name, SaveManager.extractFirstLine(content));
  }
  WelcomeScreen.hideWelcomeScreen();
  ChatPanel.clearChat();
  RecentsPanel.render();
}

/**
 * Open a file from the "Recent Files" sidebar section. Unlike openFileByPath,
 * this never touches the active folder/tree — recent files are reachable
 * regardless of which folder (if any) is currently open.
 */
async function openRecentFile(filePath) {
  if (!filePath) return;

  const saved = await SaveManager.silentSave();
  if (!saved) {
    StatusBar.showToast('Could not save current file — please check disk space or permissions.');
    return;
  }

  const result = await window.electronAPI?.readFile(filePath);
  if (!result) {
    StatusBar.showToast('File not found — removed from Recent Files.');
    StorageManager.removeRecentItem(filePath);
    RecentsPanel.render();
    return;
  }
  const content = result.content ?? '';

  if (mdEditor) {
    mdEditor.value     = content;
    mdEditor.scrollTop = 0;
    mdEditor.setSelectionRange(0, 0);
    const gutter = document.getElementById('line-numbers');
    if (gutter) gutter.scrollTop = 0;
    EditorCore.updateHighlight();
    EditorCore.updateStats();
    EditorCore.triggerUpdate();
  }
  SaveManager.markClean();
  if (typeof FolderLists !== 'undefined') FolderLists.onFileSelected(filePath); // close Tasks/Ideas if open

  const name = filePath.split(/[\\/]/).pop() || filePath;
  currentFile = { name, path: filePath };
  if (typeof ScratchNotes !== 'undefined') ScratchNotes.close();   // hide the note bar / card view
  StatusBar.updateFilename(name);
  StatusBar.updateChatContextFile(name);
  StorageManager.addRecentItem('file', filePath, name, SaveManager.extractFirstLine(content));

  const list = document.getElementById('file-list');
  if (list) {
    for (const item of list.querySelectorAll('.file-item')) {
      item.classList.toggle('active', item.dataset.path === filePath);
    }
  }

  WelcomeScreen.hideWelcomeScreen();
  ChatPanel.clearChat();
  RecentsPanel.render();
}

// Starter content shown whenever the Scratchpad would otherwise open empty.
const SCRATCHPAD_TEMPLATE = '## Scratchpad\n\nNote 1\n\nNote 2\n\nNote 3\n';
window.SCRATCHPAD_TEMPLATE = SCRATCHPAD_TEMPLATE;

/**
 * Restore the persisted untitled draft into the editor (from the "Recent
 * Files" section's draft row) after having switched away to another file.
 */
async function restoreDraftFile(content) {
  if (currentFile.path) {
    const saved = await SaveManager.silentSave();
    if (!saved) {
      StatusBar.showToast('Could not save current file — please check disk space or permissions.');
      return;
    }
  }

  // `content` is given when a Scratchpad note is opened for editing
  const draft = typeof content === 'string' ? content : (SaveManager.getDraft() || '');

  if (mdEditor) {
    mdEditor.value     = draft;
    mdEditor.scrollTop = 0;
    mdEditor.setSelectionRange(0, 0);
    const gutter = document.getElementById('line-numbers');
    if (gutter) gutter.scrollTop = 0;
    EditorCore.updateHighlight();
    EditorCore.updateStats();
    EditorCore.triggerUpdate();
  }

  document.querySelectorAll('.file-item.active').forEach(f => f.classList.remove('active'));

  if (typeof FolderLists !== 'undefined') FolderLists.onFileSelected(null); // close Tasks/Ideas if open
  currentFile = { name: 'untitled.md', path: null };
  StatusBar.updateFilename('untitled.md');
  StatusBar.updateChatContextFile('untitled.md');
  SaveManager.markDirty();

  WelcomeScreen.hideWelcomeScreen();
  ChatPanel.clearChat();
  RecentsPanel.render();
}

/**
 * Open a single .md file from the file picker (Ctrl+O or recent-items click).
 * This file isn't necessarily related to whatever folder was open before —
 * shows the full path in the header, but keeps the sidebar visible (Recent
 * Files is where this file is reachable) rather than hiding it.
 */
async function openSingleFile(filePath) {
  if (!filePath) return;

  const saved = await SaveManager.silentSave();
  if (!saved) {
    StatusBar.showToast('Could not save current file — please check disk space or permissions.');
    return;
  }

  const result = await window.electronAPI?.readFile(filePath);
  if (!result) { console.warn('[openSingleFile] could not read file:', filePath); return; }
  const content = result.content ?? '';

  if (mdEditor) {
    mdEditor.value     = content;
    mdEditor.scrollTop = 0;
    mdEditor.setSelectionRange(0, 0);
    const gutter = document.getElementById('line-numbers');
    if (gutter) gutter.scrollTop = 0;
    EditorCore.updateHighlight();
    EditorCore.triggerUpdate();
  }
  SaveManager.markClean();

  SidebarManager.setExplorerVisible(true, true);

  const label = document.getElementById('header-folder-name');
  if (label) {
    label.textContent = filePath;
    label.classList.remove('is-empty');
    label.classList.add('is-path');
  }

  selectFile(null, filePath, content.split('\n').length, content.length);

  const fileName = filePath.split(/[\\/]/).pop() || filePath;
  StorageManager.addRecentItem('file', filePath, fileName, SaveManager.extractFirstLine(content));
  WelcomeScreen.hideWelcomeScreen();
  ChatPanel.clearChat();
  RecentsPanel.render();
}

/**
 * Reset the editor to a blank untitled buffer. Assumes the caller has already
 * handled whatever was there before (saved, discarded, or it was already
 * empty) — this just performs the reset.
 */
function _resetToBlankUntitled() {
  if (mdEditor) {
    mdEditor.value     = '';   // a new page starts empty
    mdEditor.scrollTop = 0;
    mdEditor.setSelectionRange(0, 0);
    const gutter = document.getElementById('line-numbers');
    if (gutter) gutter.scrollTop = 0;
    EditorCore.updateHighlight();
    EditorCore.updateStats();
    EditorCore.triggerUpdate();
  }

  document.querySelectorAll('.file-item.active').forEach(f => f.classList.remove('active'));

  if (typeof FolderLists !== 'undefined') FolderLists.onFileSelected(null); // close Tasks/Ideas if open
  currentFile = { name: 'untitled.md', path: null };
  StatusBar.updateFilename('untitled.md');
  StatusBar.updateChatContextFile('untitled.md');
  SaveManager.markClean();
  SaveManager.clearDraft();   // also detaches it from its Scratchpad note
}

/**
 * Start a fresh in-memory, unsaved document (Ctrl+N).
 * Unlike the explorer's "New File" (which creates a file inside a folder and
 * needs the sidebar visible), this has no folder/explorer dependency at all —
 * it works identically whether or not a folder is open or the sidebar is shown.
 */
async function newUntitledFile() {
  if (currentFile.path) {
    // Existing saved file with unsaved edits — auto-save silently, same as
    // switching to another file elsewhere in the app.
    const saved = await SaveManager.silentSave();
    if (!saved) {
      StatusBar.showToast('Could not save current file — please check disk space or permissions.');
      return;
    }

    // There's only one untitled slot at a time. If an earlier untitled
    // buffer was switched away from and left abandoned in Recent Files with
    // real content, starting a new blank one would otherwise silently wipe
    // it — ask first.
    if (SaveManager.hasDraft() && SaveManager.getDraft()) {
      const choice = await window.electronAPI?.confirmUnsaved();
      if (choice === 'cancel' || !choice) return;
      if (choice === 'save') {
        const ok = await SaveManager.saveDraftAs();
        if (!ok) return;
      }
    }
  } else if (SaveManager.isDirty()) {
    // Unsaved untitled buffer — there's no file to silently save to, so ask
    // before discarding its content.
    const choice = await window.electronAPI?.confirmUnsaved();
    if (choice === 'cancel' || !choice) return;
    if (choice === 'save') {
      await SaveManager.saveFile(); // opens the native Save-As dialog
      if (SaveManager.isDirty()) return; // user cancelled the save dialog — abort
    }
  }

  _resetToBlankUntitled();

  WelcomeScreen.hideWelcomeScreen();
  ChatPanel.clearChat();
  setMode('edit');
  RecentsPanel.render();
}

/**
 * Discard the untitled buffer that's *currently loaded* in the editor, from
 * the Recent Files draft row's × button (after the confirm dialog already
 * approved it). Distinct from newUntitledFile — the caller has already
 * decided to discard, so this never re-prompts.
 */
function discardLiveUntitledDraft() {
  _resetToBlankUntitled();
  WelcomeScreen.hideWelcomeScreen();
  ChatPanel.clearChat();
  RecentsPanel.render();
}

/* ── Handle deleted/moved file ────────────────────────────────────── */

function _handleCurrentFileDeleted(deletedPath) {
  const name = deletedPath.split(/[\\/]/).pop() || deletedPath;
  currentFile = { name: 'untitled.md', path: null };
  StatusBar.updateFilename('untitled.md');
  StatusBar.updateChatContextFile('untitled.md');
  SaveManager.markClean();
  StatusBar.showToast(`"${name}" was deleted or moved outside the app`);
}

/* ── Global keyboard shortcuts ────────────────────────────────────── */

// Ctrl+S — save
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); SaveManager.saveFile(); }
});

// Ctrl+` — cycle edit → split → preview
document.addEventListener('keydown', e => {
  if (e.key === '`' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    const next = { edit: 'split', split: 'preview', preview: 'edit' };
    setMode(next[currentMode] || 'edit');
  }
});

// Ctrl+O — open file
document.addEventListener('keydown', async e => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'o') {
    e.preventDefault();
    const result = await window.electronAPI?.openFile();
    if (result?.filePath) await openSingleFile(result.filePath);
  }
});

// Ctrl+N (and the old Ctrl+Shift+N) — new file in the Explorer's active folder.
// In Recent Only mode there's no folder, so it starts an untitled file instead.
document.addEventListener('keydown', async e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
    e.preventDefault();
    await FileOperations.triggerExplorerNewFile();
  }
});

/* ── Window close guards ──────────────────────────────────────────── */

// Block close when unsaved — triggers Electron's will-prevent-unload.
// The untitled Scratchpad buffer is exempt: its content is always silently
// persisted to the draft file (see the fire-and-forget silentSave() below),
// so there's nothing at risk worth interrupting close for.
window.addEventListener('beforeunload', (e) => {
  // A block still open in Preview Quick Edit hasn't reached the editor yet —
  // commit it first so it's marked dirty and included in the save.
  if (typeof QuickEdit !== 'undefined') QuickEdit.flush();
  if (typeof TableBuilder !== 'undefined') TableBuilder.flush();
  const isScratchpad = !currentFile.path;
  if (SaveManager.isDirty() && !isScratchpad && !SaveManager.isBypassBeforeUnload()) {
    // Unsaved file: the main process asks Save / Discard / Cancel. Don't save
    // here, or "Discard changes" would already have been overwritten.
    e.preventDefault();
    e.returnValue = '';
    return;
  }
  // Otherwise fire-and-forget a silent save (keeps the Scratchpad draft
  // current; Electron drains IPC before teardown).
  SaveManager.silentSave();
});

/* ── Editor selection → AI chat ───────────────────────────────────── */

if (mdEditor) {
  document.addEventListener('selectionchange', () => {
    if (document.activeElement !== mdEditor) return;
    ChatPanel.captureEditorSelection();
  });
}

/* ── Welcome screen: Escape to dismiss ───────────────────────────── */

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && currentFile.path) {
    const screen = document.getElementById('welcome-screen');
    if (screen && !screen.classList.contains('hidden')) WelcomeScreen.hideWelcomeScreen();
  }
});

/* ── Preview: link click handler ─────────────────────────────────── */
// Intercepts all anchor clicks in the preview pane.
// http/https → default OS browser via shell.openExternal
// .md/.markdown/.txt → open in editor, resolved relative to current file

if (previewContent) {
  previewContent.addEventListener('click', async (e) => {
    const anchor = e.target.closest('a[href]');
    if (!anchor) return;
    e.preventDefault();

    const href = anchor.getAttribute('href');
    if (href.startsWith('#')) {
      // In-document link (e.g. a table of contents entry) — scroll the
      // matching heading into view instead of doing nothing, since the
      // preview pane isn't a real page the browser can navigate within.
      const targetId = href.slice(1);
      const target = targetId && previewContent.querySelector(`#${CSS.escape(targetId)}`);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (/^https?:\/\//i.test(href)) {
      await window.electronAPI.openExternal(href);
    } else if (/\.(md|markdown|txt)$/i.test(href)) {
      const currentPath = currentFile.path;
      if (!currentPath) return;
      const sep = currentPath.includes('\\') ? '\\' : '/';
      const dir = currentPath.replace(/[/\\][^/\\]+$/, '');
      const normalized = href.replace(/\//g, sep).replace(/^\.[\\/]/, '');
      await openFileByPath(dir + sep + normalized);
    }
  });
}

/* ── Toolbar button listeners ─────────────────────────────────────── */

document.getElementById('theme-toggle')?.addEventListener('click', ThemeManager.toggleTheme);
document.getElementById('btn-save')?.addEventListener('click',     SaveManager.saveFile);
document.getElementById('btn-export')?.addEventListener('click',   SaveManager.exportFile);

/* ═══════════════════════════════════════════════════════════════════
   DOMContentLoaded — initialise all modules
   ═══════════════════════════════════════════════════════════════════ */

document.addEventListener('DOMContentLoaded', async () => {

  ThemeManager.applyStoredTheme();
  SidebarManager.initSidebarToggles();
  SearchPanel.init();
  InShort.init();
  FileTreeManager.initFolderDropdown();
  RecentsPanel.applyExplorerMode();

  const _version = window.electronAPI?.appVersion;
  if (_version) {
    document.title = `MoilStack .md ${_version}`;
    const sbVersion = document.getElementById('sbVersion');
    if (sbVersion) sbVersion.textContent = `v${_version}`;
  }

  const _openFileParam = new URLSearchParams(location.search).get('openFile');

  let _startupDone;
  let _osOpens = new Promise(resolve => { _startupDone = resolve; });

  // Register OS IPC listeners before any awaits — did-finish-load fires while
  // the async DOMContentLoaded callback is suspended, so messages arrive early.
  if (window.electronAPI?.onOpenFileFromOS) {
    window.electronAPI.onOpenFileFromOS((filePath) => {
      if (localStorage.getItem('openFilesIn') === 'new-window') {
        window.electronAPI.openInNewWindow(filePath);
        return;
      }
      // One at a time, and not before startup is done (several files can arrive at once)
      _osOpens = _osOpens.then(async () => {
        window.electronAPI.window?.focus();
        SidebarManager.setExplorerVisible(true, true);
        await openFileByPath(filePath, { fromOS: true });
      }).catch(err => console.error('[open from OS]', err));
    });
  }

  // ── IPC: OS folder open (taskbar jump list) ───────────────────────
  if (window.electronAPI?.onOpenFolderFromOS) {
    window.electronAPI.onOpenFolderFromOS(async (folderPath) => {
      SidebarManager.setExplorerVisible(true, false);
      const folderName = folderPath.split(/[\\/]/).filter(Boolean).pop() || folderPath;
      StorageManager.addRecentItem('folder', folderPath, folderName);
      await FileTreeManager.setActiveFolder(folderPath);
    });
  }

  // ── Welcome screen quick-action buttons ──────────────────────────
  document.getElementById('welcome-btn-open-folder')?.addEventListener('click', async () => {
    const result = await window.electronAPI?.openFolder();
    if (result?.folderPath) {
      SidebarManager.setExplorerVisible(true, false);
      const folderName = result.folderPath.split(/[\\/]/).filter(Boolean).pop() || result.folderPath;
      StorageManager.addRecentItem('folder', result.folderPath, folderName);
      await FileTreeManager.setActiveFolder(result.folderPath);
    }
  });

  document.getElementById('welcome-btn-open-file')?.addEventListener('click', async () => {
    const result = await window.electronAPI?.openFile();
    if (result?.filePath) await openSingleFile(result.filePath);
  });

  document.getElementById('welcome-close-btn')?.addEventListener('click', () => {
    WelcomeScreen.hideWelcomeScreen();
  });

  const launchBehavior = localStorage.getItem('launchBehavior') || 'untitled';
  // Draft cache lives in memory (see saveManager.js) — load it from disk once
  // before anything reads getDraft()/hasDraft().
  await SaveManager.initDraft();
  // Scratchpad note cards (moves an existing draft into the first card once)
  await ScratchNotes.init();
  // An unsaved draft from a previous session outranks both the Recents screen
  // and the "start blank" preference — there's real work to hand back.
  const _pendingDraft  = _openFileParam ? '' : SaveManager.getDraft();

  if (!_openFileParam && !_pendingDraft && launchBehavior !== 'untitled' && launchBehavior !== 'first-file' && launchBehavior !== 'tasks') {
    WelcomeScreen.showWelcomeScreen();
  }

  const savedFolder = sessionStorage.getItem('lastFolder') || localStorage.getItem('lastFolder');
  if (savedFolder) await FileTreeManager.setActiveFolder(savedFolder);

  StatusBar.updateFilename(currentFile.name);

  // ── EditorCore init ───────────────────────────────────────────────
  EditorCore.init({
    getEditor:          () => mdEditor,
    getPreviewContent:  () => previewContent,
    markDirty:          SaveManager.markDirty,
    saveFile:           SaveManager.saveFile,
    getCurrentFilePath: () => currentFile.path,
    onEditorInput:      () => FindReplaceWidget.resyncIfOpen(),
    getFindState:       () => FindReplaceWidget.getFindState(),
  });

  // ── QuickEdit — double-click a block in Preview to edit it in place ─
  QuickEdit.init({
    getEditor:         () => mdEditor,
    getPreviewContent: () => previewContent,
  });

  // ── ChatPanel init — must run BEFORE EditorCore.updateStats() ─────
  StatusBar.updateChatContextFile(currentFile.name);

  ChatPanel.init({
    getEditor:                () => document.getElementById('mdEditor'),
    getCurrentFile:           () => currentFile,
    escapeHtml:               MarkdownRenderer.escapeHtml,
    setEditorContentNative:   EditorCore.setEditorContentNative,
    replaceRangeNative:       EditorCore.replaceRangeNative,
    saveFile:                 SaveManager.saveFile,
    updateStats:              EditorCore.updateStats,
    updateHighlight:          EditorCore.updateHighlight,
    triggerUpdate:            EditorCore.triggerUpdate,
    syncRuler:                EditorCore.syncRuler,
    visualRowsForLine:        EditorCore.visualRowsForLine,
    getRulerCtx:              EditorCore.getRulerCtx,
    getRulerWidth:            EditorCore.getRulerWidth,
    getRulerLineH:            EditorCore.getRulerLineH,
  });

  AIActions.init({
    getEditor:          () => document.getElementById('mdEditor'),
    getFilename:        () => currentFile.name,
    replaceRangeNative: EditorCore.replaceRangeNative,
    setEditorContentNative: EditorCore.setEditorContentNative,
    updateHighlight:    EditorCore.updateHighlight,
    triggerUpdate:      EditorCore.triggerUpdate,
  });

  EditorCore.updateStats();

  if (_openFileParam) {
    // Opened via "Open in New Window" (Explorer context menu) or Windows
    // Explorer/file association. This file isn't necessarily related to
    // whatever folder was open before — persist the sidebar as visible
    // (Recent Files is where this file is reachable) rather than hiding it;
    // it now only closes if the user explicitly toggles it via the header icon.
    SidebarManager.setExplorerVisible(true, true);
    await openFileByPath(_openFileParam, { fromOS: true });
  } else if (_pendingDraft) {
    await newUntitledFile();
    if (mdEditor) {
      mdEditor.value = _pendingDraft;
      EditorCore.updateHighlight();
      EditorCore.updateStats();
      EditorCore.triggerUpdate();
    }
    SaveManager.markDirty();
  } else if (launchBehavior === 'untitled') {
    await newUntitledFile();
    // "Start in Scratchpad" shows the note cards
    ScratchNotes.open();
  } else if (launchBehavior === 'tasks') {
    // "Start in Tasks" — the Scratchpad sits underneath; with no folder open
    // there are no tasks to show, so the Scratchpad is all you get.
    await newUntitledFile();
    if (savedFolder && typeof Tasks !== 'undefined') {
      await Tasks.setRoot(savedFolder); // make sure the folder is set before opening
      await Tasks.open();
    }
  } else if (launchBehavior === 'first-file') {
    // "Open first file in Explorer" — take the top-most file row as shown in
    // the sidebar (pinned files first, then the active folder's tree/list),
    // same order the user sees, not a re-derived alphabetical walk.
    const firstItem = document.querySelector('#file-list .file-item');
    if (firstItem?.dataset.path) {
      await openFileByPath(firstItem.dataset.path);
    } else {
      WelcomeScreen.showWelcomeScreen();
    }
  }

  if (!_openFileParam) ChatPanel.clearChat();
  ChatPanel.updateChatCount();
  ChatPanel.updateTokenEstimate();
  ChatPanel.updateFileSizeWarning();

  // Startup Mode applies to every launch outcome above — restored draft,
  // fresh untitled, first-file, or an existing file — so it stays consistent
  // regardless of which "On Launch" path was taken.
  const startupMode = localStorage.getItem('startupMode') || 'preview';
  setMode(startupMode);

  // ── IPC: Save-and-close (user clicked "Save" in unsaved-changes dialog)
  window.electronAPI?.onSaveAndClose?.(async () => {
    await SaveManager.saveFile();
    if (!SaveManager.isDirty()) {
      SaveManager.setBypassBeforeUnload(true);
      window.close();
    }
  });

  // ── IPC: Discard-and-close (user clicked "Discard" in unsaved-changes dialog)
  window.electronAPI?.onDiscardAndClose?.(() => {
    SaveManager.setBypassBeforeUnload(true);
    window.close();
  });

  // ── Custom title-bar window controls ──────────────────────────────
  // macOS gets native traffic lights (see titleBarStyle: 'hiddenInset' in
  // main/index.js) so the custom Windows-style buttons must not render there.
  const _wcContainer = document.getElementById('window-controls');
  if (window.electronAPI?.platform === 'darwin') {
    _wcContainer?.remove();
    document.body.classList.add('platform-darwin');
  }
  if (window.electronAPI?.translucent) document.body.classList.add('translucent');

  const _wcMinimize = document.getElementById('wc-minimize');
  const _wcMaximize = document.getElementById('wc-maximize');
  const _wcClose    = document.getElementById('wc-close');

  if (_wcMinimize) _wcMinimize.addEventListener('click', () => window.electronAPI?.window?.minimize())
  if (_wcClose)    _wcClose.addEventListener('click',    () => window.electronAPI?.window?.close())
  if (_wcMaximize) {
    _wcMaximize.addEventListener('click', () => window.electronAPI?.window?.toggleMaximize())

    const MAXIMIZE_ICON = `<rect x="0.6" y="0.6" width="8.8" height="8.8" rx="0.5" stroke="currentColor" stroke-width="1.2"/>`
    const RESTORE_ICON  = `<rect x="2" y="0.6" width="7.4" height="7.4" rx="0.5" stroke="currentColor" stroke-width="1.2"/>
      <polyline points="2,2 0.6,2 0.6,9.4 8,9.4 8,8" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>`

    function _updateMaximizeIcon(isMax) {
      const icon = document.getElementById('wc-maximize-icon')
      if (icon) icon.innerHTML = isMax ? RESTORE_ICON : MAXIMIZE_ICON
      _wcMaximize.title = isMax ? 'Restore' : 'Maximize'
      _wcMaximize.setAttribute('aria-label', isMax ? 'Restore window' : 'Maximize window')
    }

    const _isMax = await window.electronAPI?.window?.isMaximized()
    _updateMaximizeIcon(_isMax)
    window.electronAPI?.window?.onMaximizedChange(_updateMaximizeIcon)
  }

  // ── Window focus: refresh sidebar ─────────────────────────────────
  let _focusRefreshTimer = null;

  window.addEventListener('focus', () => {
    clearTimeout(_focusRefreshTimer);
    _focusRefreshTimer = setTimeout(async () => {
      const folderPath = sessionStorage.getItem('lastFolder');
      if (!folderPath) return;

      const prevFilePath = currentFile.path;
      await FileTreeManager.setActiveFolder(folderPath);

      // Only treat a missing tree entry as "deleted" when the open file was
      // actually supposed to live inside the active folder. A file saved,
      // opened, or reopened from elsewhere (Save-As to another location,
      // Ctrl+O, a Recent Files entry from a different folder) is correctly
      // absent from this tree — that's not a deletion.
      const insideActiveFolder = prevFilePath && (
        prevFilePath.startsWith(folderPath + '/') ||
        prevFilePath.startsWith(folderPath + '\\')
      );

      if (insideActiveFolder) {
        if (FileTreeManager.fileExistsInTree(prevFilePath)) {
          FileTreeManager.restoreActiveItem();
        } else {
          _handleCurrentFileDeleted(prevFilePath);
        }
      }
    }, 300);
  });

  RecentsPanel.render();

  // ── Startup UI work is done — show the window now ──────────────────
  window.electronAPI?.notifyReady?.();
  _startupDone();

});
