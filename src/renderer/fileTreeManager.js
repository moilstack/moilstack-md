/**
 * fileTreeManager.js — Sidebar file-tree rendering, drag-drop, folder navigation.
 *
 * EditorCore, ChatPanel, and selectFile (index.js) are resolved lazily at call time.
 */

const FileTreeManager = (() => {

  /* ── Private state ────────────────────────────────────────────────── */

  let _cachedTree = null;

  /* ── SVG templates ────────────────────────────────────────────────── */

  const FILE_ICON_SVG = `<svg class="icon-file" width="12" height="12" viewBox="0 0 12 12" fill="none"
     xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M2 1.5h5.5L10 4v6.5a.5.5 0 0 1-.5.5h-7a.5.5 0 0 1-.5-.5v-9A.5.5 0 0 1 2 1.5Z"
        stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/>
  <path d="M7.5 1.5V4H10" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/>
</svg>`;

  // Markdown file — document with a ↓ arrow (nod to the M↓ markdown logo)
  const MD_ICON_SVG = `<svg class="icon-file icon-file--md" width="12" height="12" viewBox="0 0 12 12" fill="none"
     xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M2 1.5h5.5L10 4v6.5a.5.5 0 0 1-.5.5h-7a.5.5 0 0 1-.5-.5v-9A.5.5 0 0 1 2 1.5Z"
        stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/>
  <path d="M7.5 1.5V4H10" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/>
  <path d="M6 5.5v3M4.5 7l1.5 1.5L7.5 7" stroke="currentColor" stroke-width="1"
        stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

  // Plain-text file — document with three text lines inside
  const TXT_ICON_SVG = `<svg class="icon-file icon-file--txt" width="12" height="12" viewBox="0 0 12 12" fill="none"
     xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M2 1.5h5.5L10 4v6.5a.5.5 0 0 1-.5.5h-7a.5.5 0 0 1-.5-.5v-9A.5.5 0 0 1 2 1.5Z"
        stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/>
  <path d="M7.5 1.5V4H10" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/>
  <path d="M3.5 5.5h5M3.5 7h5M3.5 8.5h3" stroke="currentColor" stroke-width="0.9"
        stroke-linecap="round"/>
</svg>`;

  function _fileIconSVG(fileName) {
    const dot = fileName.lastIndexOf('.');
    const ext = dot !== -1 ? fileName.slice(dot).toLowerCase() : '';
    if (ext === '.md')  return MD_ICON_SVG;
    if (ext === '.txt') return TXT_ICON_SVG;
    return FILE_ICON_SVG;
  }

  const FOLDER_ICON_SVG = `<svg class="icon-folder" width="13" height="13" viewBox="0 0 15 15" fill="none"
     xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M1.5 3.5A1 1 0 0 1 2.5 2.5h3.379a1 1 0 0 1 .707.293L7.293 4H12.5A1 1 0 0 1 13.5 5v6a1 1 0 0 1-1 1h-10A1 1 0 0 1 1.5 11V3.5Z"
        stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>
</svg>`;

  const PIN_ICON_SVG = (pinned) => `
  <svg class="pin-icon" width="11" height="11" viewBox="0 0 24 24" fill="${pinned ? 'currentColor' : 'none'}"
       xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M12 2l2.4 6H20l-4.8 3.6 1.8 6L12 14l-5 3.6 1.8-6L4 8h5.6L12 2z"
          stroke="currentColor" stroke-width="2"
          stroke-linejoin="round" stroke-linecap="round"/>
  </svg>`;

  const REMOVE_ICON_SVG = `<svg width="9" height="9" viewBox="0 0 9 9" fill="none"
     xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M1 1l7 7M8 1 1 8" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
</svg>`;

  /* ── HTML builders ────────────────────────────────────────────────── */

  function _escHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Only treat a leading `---`…`---` block as frontmatter to skip if it
  // actually contains YAML (`key: value`) — otherwise it's just two
  // horizontal rules with ordinary prose between them.
  function _looksLikeYaml(fmText) {
    return /^[ \t]*[A-Za-z0-9_-]+:([ \t]|$)/m.test(fmText);
  }

  function _extractFirstLine(content) {
    let text = content;
    if (text.startsWith('---')) {
      const fmEnd = text.indexOf('\n---', 3);
      if (fmEnd !== -1 && _looksLikeYaml(text.slice(3, fmEnd))) text = text.slice(fmEnd + 4);
    }
    for (const line of text.split('\n')) {
      const stripped = line
        .replace(/^#+\s*/, '')
        .replace(/\*\*(.+?)\*\*/g, '$1')
        .replace(/\*(.+?)\*/g, '$1')
        .replace(/`(.+?)`/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .trim();
      if (stripped) return stripped.slice(0, 100);
    }
    return '';
  }

  /** Small tag icon after a file name; hover lists the tags. */
  function _tagIndicatorHTML(tags) {
    if (!tags || !tags.length) return '';
    const list = _escHtml(tags.map(t => '#' + t).join(', '));
    return `<span class="file-item__tag-ind" title="${list}" aria-label="Tags: ${list}">` +
      `<svg width="11" height="11" viewBox="0 0 14 14" fill="none" aria-hidden="true">` +
      `<path d="M1.5 2.5v4l6 6 5-5-6-6h-4a1 1 0 0 0-1 1Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>` +
      `<circle cx="4.5" cy="4.5" r="1" fill="currentColor"/></svg>${tags.length}</span>`;
  }

  function _fileItemHTML(filePath, fileName, pinned, depth, firstLine, tags) {
    const escapedPath = filePath.replace(/"/g, '&quot;');
    const indent = (depth || 0) * 12;
    if (firstLine) {
      return `
      <div class="file-item file-item--pinned file-item--with-preview"
           draggable="true"
           data-path="${escapedPath}"
           style="padding-left:${14 + indent}px">
        <div class="file-item__tree-row">
          ${_fileIconSVG(fileName)}
          <span>${fileName}</span>
          ${_tagIndicatorHTML(tags)}
          <button class="file-pin-btn file-pin-btn--active"
                  data-pin-path="${escapedPath}"
                  title="Unpin file" aria-pressed="true">
            ${PIN_ICON_SVG(true)}
          </button>
        </div>
        <div class="file-item__tree-preview">${_escHtml(firstLine)}</div>
      </div>`;
    }
    return `
      <div class="file-item${pinned ? ' file-item--pinned' : ''}"
           draggable="true"
           data-path="${escapedPath}"
           style="padding-left:${14 + indent}px">
        ${_fileIconSVG(fileName)}
        <span>${fileName}</span>
        ${_tagIndicatorHTML(tags)}
        <button class="file-pin-btn${pinned ? ' file-pin-btn--active' : ''}"
                data-pin-path="${escapedPath}"
                title="${pinned ? 'Unpin file' : 'Pin file'}"
                aria-pressed="${pinned}">
          ${PIN_ICON_SVG(pinned)}
        </button>
      </div>`;
  }

  function _flatFileItemHTML(file, pinned, label) {
    const escapedPath = file.path.replace(/"/g, '&quot;');
    const tags = file.tags || [];
    const preview = file.firstLine || '';
    const labelDot = label
      ? `<svg class="file-item__label-dot" width="8" height="8" viewBox="0 0 8 8" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><circle cx="4" cy="4" r="4" fill="${label.color}"/></svg>`
      : '';
    return `
      <div class="file-item file-item--flat${pinned ? ' file-item--pinned' : ''}"
           draggable="true"
           data-path="${escapedPath}">
        <div class="file-item__main">
          ${_fileIconSVG(file.name)}
          <span class="file-item__name">${file.name}</span>
          ${labelDot}
          ${_tagIndicatorHTML(tags)}
          <button class="file-pin-btn${pinned ? ' file-pin-btn--active' : ''}"
                  data-pin-path="${escapedPath}"
                  title="${pinned ? 'Unpin file' : 'Pin file'}"
                  aria-pressed="${pinned}">
            ${PIN_ICON_SVG(pinned)}
          </button>
        </div>
        ${preview ? `<div class="file-item__preview"><span>${_escHtml(preview)}</span></div>` : ''}
      </div>`;
  }

  function _folderRowHTML(node, depth) {
    const escapedPath = node.path.replace(/"/g, '&quot;');
    const indent = depth * 12;
    const collapsed = StorageManager.isFolderCollapsed(node.path);
    return `
      <div class="folder-row${collapsed ? '' : ' open'}"
           data-folder-path="${escapedPath}"
           data-depth="${depth}"
           style="padding-left:${8 + indent}px">
        <svg class="folder-row__chevron" width="10" height="10" viewBox="0 0 10 10"
             fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <path d="M3 2l4 3-4 3" stroke="currentColor" stroke-width="1.4"
                stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        ${FOLDER_ICON_SVG}
        <span class="folder-row__name">${node.name}</span>
      </div>`;
  }

  const MAX_FOLDER_DEPTH = 4; // 0-based: shows five levels (0 → 1 → 2 → 3 → 4)

  function _getExplorerMode() {
    return localStorage.getItem('explorerMode') || 'multi-level';
  }

  /**
   * Root-only mode shows a flat, date-grouped file list with no sub-folders,
   * so New Folder (nowhere to see the folder) and Collapse All (nothing to
   * collapse) are both meaningless there — disable them in that mode.
   */
  function _updateFolderToolbarButtons() {
    const rootOnly = _getExplorerMode() === 'root-only';

    const newFolderBtn = document.getElementById('btn-new-folder');
    if (newFolderBtn) {
      newFolderBtn.disabled = rootOnly;
      newFolderBtn.title = rootOnly
        ? 'New Folder (unavailable in Root folder only mode)'
        : 'New Folder';
    }

    const organizeBtn = document.getElementById('btn-organize');
    if (organizeBtn) {
      organizeBtn.disabled = rootOnly;
      organizeBtn.title = rootOnly
        ? 'Organize with AI (unavailable in Root folder only mode)'
        : 'Organize with AI…';
    }

    const collapseAllBtn = document.getElementById('btn-collapse-all');
    if (collapseAllBtn) {
      collapseAllBtn.disabled = rootOnly;
      collapseAllBtn.title = rootOnly
        ? 'Collapse All (unavailable in Root folder only mode)'
        : 'Collapse All';
    }
  }

  function _dayStart(ts) {
    const d = new Date(ts);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }

  function _renderRootOnlyView(entries, pinnedPaths, labelsMap) {
    const sorted = entries.slice().sort((a, b) => (b.modified || 0) - (a.modified || 0));

    const now = Date.now();
    const today     = _dayStart(now);
    const yesterday = _dayStart(now - 86400000);
    const weekStart = _dayStart(now - (new Date().getDay() * 86400000));

    const GROUP_ORDER = ['Today', 'Yesterday', 'This Week'];
    const groups = {};

    for (const file of sorted) {
      let group;
      if (!file.modified) {
        group = 'Older';
      } else {
        const d = _dayStart(file.modified);
        if (d >= today)       group = 'Today';
        else if (d >= yesterday) group = 'Yesterday';
        else if (d >= weekStart) group = 'This Week';
        else group = new Date(file.modified).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
      }
      if (!groups[group]) groups[group] = [];
      groups[group].push(file);
    }

    const orderedGroups = [
      ...GROUP_ORDER.filter(g => groups[g]),
      ...Object.keys(groups).filter(g => !GROUP_ORDER.includes(g)),
    ];

    let html = '';
    for (const group of orderedGroups) {
      html += `<div class="file-date-group-header">${group}</div>`;
      for (const file of groups[group]) {
        html += _flatFileItemHTML(file, pinnedPaths.has(file.path), labelsMap[file.path]);
      }
    }
    return html;
  }

  function _renderTreeEntries(entries, depth, pinnedPaths) {
    let html = '';
    for (const entry of entries) {
      if (entry.type === 'folder') {
        html += _folderRowHTML(entry, depth);
        if (!StorageManager.isFolderCollapsed(entry.path) && entry.children && depth < MAX_FOLDER_DEPTH) {
          html += _renderTreeEntries(entry.children, depth + 1, pinnedPaths);
        }
      } else {
        html += _fileItemHTML(entry.path, entry.name, pinnedPaths.has(entry.path), depth, undefined, entry.tags);
      }
    }
    return html;
  }

  function _collectFiles(entries) {
    const result = [];
    for (const e of entries) {
      if (e.type === 'file') result.push(e);
      else if (e.type === 'folder' && e.children) result.push(..._collectFiles(e.children));
    }
    return result;
  }

  // Mirrors folder:read ordering in main: folders before files, each group
  // newest-modified first (a folder's time is its newest file's), then name.
  function _resortTree(entries) {
    for (const e of entries) {
      if (e.type === 'folder') {
        _resortTree(e.children ?? []);
        e.modified = (e.children ?? []).reduce((m, c) => Math.max(m, c.modified || 0), 0);
      }
    }
    entries.sort((a, b) => {
      if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
      const diff = (b.modified || 0) - (a.modified || 0);
      if (diff !== 0) return diff;
      return a.name.localeCompare(b.name);
    });
  }

  /* ── Restore active item after re-render ──────────────────────────── */

  function restoreActiveItem() {
    if (!currentFile?.path) return;
    const list = document.getElementById('file-list');
    for (const item of list?.querySelectorAll('.file-item') ?? []) {
      if (item.dataset.path === currentFile.path) {
        item.classList.add('active');
        break;
      }
    }
  }

  /* ── Public helpers ───────────────────────────────────────────────── */

  function getCachedTree()               { return _cachedTree; }
  function fileExistsInTree(filePath)    {
    return _collectFiles(_cachedTree ?? []).some(f => f.path === filePath);
  }

  function collapseAll() {
    StorageManager.collapseAllFolders(_cachedTree);
    renderFileTree().then(restoreActiveItem);
  }

  function touchFile(filePath, firstLine, tags) {
    const file = _collectFiles(_cachedTree ?? []).find(f => f.path === filePath);
    if (file) {
      file.modified = Date.now();
      if (firstLine !== undefined) file.firstLine = firstLine;
      if (tags !== undefined) file.tags = tags;
      _resortTree(_cachedTree);
      // renderFileTree is async — re-mark the open file once the new rows exist
      renderFileTree().then(restoreActiveItem);
    }
  }

  /* ── Render ───────────────────────────────────────────────────────── */

  async function renderFileTree() {
    const list = document.getElementById('file-list');
    if (!list) return;

    const entries = _cachedTree;
    if (!entries || entries.length === 0) {
      list.innerHTML = '<span class="file-list__empty">No files in this folder</span>';
      return;
    }

    const folderPath  = sessionStorage.getItem('lastFolder') || '';
    const [pinnedPaths, labelsMap] = await Promise.all([
      StorageManager.getPinnedForFolder(folderPath).then(p => new Set(p)),
      window.electronAPI?.labels?.get().catch(() => ({})) ?? Promise.resolve({}),
    ]);
    const pinnedFiles = _collectFiles(entries).filter(f => pinnedPaths.has(f.path));

    let html = '';

    const rootOnly = _getExplorerMode() === 'root-only';

    let pinnedFirstLines = {};
    if (!rootOnly && pinnedFiles.length > 0) {
      const reads = await Promise.all(
        pinnedFiles.map(f => window.electronAPI?.readFile(f.path).catch(() => null))
      );
      pinnedFiles.forEach((f, i) => {
        const content = reads[i]?.content;
        if (content) pinnedFirstLines[f.path] = _extractFirstLine(content);
      });
    }

    if (pinnedFiles.length > 0) {
      html += `<div class="file-list-section-header">Pinned</div>`;
      html += pinnedFiles.map(f => rootOnly
        ? _flatFileItemHTML(f, true, labelsMap[f.path])
        : _fileItemHTML(f.path, f.name, true, 0, pinnedFirstLines[f.path], f.tags)
      ).join('');
    }

    if (rootOnly) {
      if (pinnedFiles.length > 0) {
        html += `<div class="file-list-section-header file-list-section-header--files">Files</div>`;
      }
      html += _renderRootOnlyView(entries, pinnedPaths, labelsMap);
    } else {
      if (pinnedFiles.length > 0) {
        html += `<div class="file-list-section-header file-list-section-header--files">Files</div>`;
      }
      html += _renderTreeEntries(entries, 0, pinnedPaths);
    }
    list.innerHTML = html;

    /* ── Folder rows: collapse toggle + context menu ────────────────── */
    list.querySelectorAll('.folder-row').forEach(row => {
      row.addEventListener('click', () => {
        StorageManager.toggleFolderCollapse(row.dataset.folderPath);
        renderFileTree().then(restoreActiveItem);
      });
      row.addEventListener('contextmenu', e => {
        e.preventDefault();
        ContextMenus.showFolderCtxMenu(
          row.dataset.folderPath,
          parseInt(row.dataset.depth, 10),
          e.clientX, e.clientY
        );
      });
    });

    /* ── Pin button ─────────────────────────────────────────────────── */
    list.querySelectorAll('.file-pin-btn').forEach(btn => {
      btn.addEventListener('click', async e => {
        e.stopPropagation();
        await StorageManager.togglePinFile(folderPath, btn.dataset.pinPath);
        await renderFileTree();
        restoreActiveItem();
      });
    });

    /* ── File click — open in editor ────────────────────────────────── */
    list.querySelectorAll('.file-item').forEach(item => {
      item.addEventListener('click', async () => {
        if (item.classList.contains('active')) {
          // Already open — just bring it back if the Tasks/Ideas view is covering it
          if (typeof FolderLists !== 'undefined') FolderLists.onFileSelected(item.dataset.path);
          return;
        }
        await SaveManager.silentSave();

        list.querySelectorAll('.file-item.active').forEach(el => el.classList.remove('active'));
        item.classList.add('active');

        const filePath = item.dataset.path;
        const result   = await window.electronAPI?.readFile(filePath);
        const content  = result?.content ?? '';

        const editor = document.getElementById('mdEditor');
        if (editor) {
          editor.value     = content;
          editor.scrollTop = 0;
          const gutter = document.getElementById('line-numbers');
          if (gutter) gutter.scrollTop = 0;
          EditorCore.updateHighlight();
          EditorCore.triggerUpdate();
        }
        SaveManager.markClean();

        const lines = content.split('\n').length;
        selectFile(item, filePath, lines, content.length);
        WelcomeScreen.hideWelcomeScreen();
        ChatPanel.clearChat();
        // Not added to Recent Files — it's already reachable right here in the tree.
        RecentsPanel.render();
      });

      item.addEventListener('contextmenu', e => {
        e.preventDefault();
        ContextMenus.showFileCtxMenu(item.dataset.path, e.clientX, e.clientY);
      });
    });

    /* ── Drag-and-drop: move files between folders ──────────────────── */
    let _draggedPath = null;

    list.querySelectorAll('.file-item').forEach(item => {
      item.addEventListener('dragstart', e => {
        _draggedPath = item.dataset.path;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', _draggedPath);
        setTimeout(() => item.classList.add('file-item--dragging'), 0);
      });
      item.addEventListener('dragend', () => {
        item.classList.remove('file-item--dragging');
        _draggedPath = null;
      });
    });

    // Drop target: folder rows
    list.querySelectorAll('.folder-row').forEach(row => {
      row.addEventListener('dragover', e => {
        if (!_draggedPath) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        row.classList.add('folder-row--drag-over');
      });
      row.addEventListener('dragleave', e => {
        if (!row.contains(e.relatedTarget)) row.classList.remove('folder-row--drag-over');
      });
      row.addEventListener('drop', async e => {
        e.preventDefault();
        row.classList.remove('folder-row--drag-over');
        const src = e.dataTransfer.getData('text/plain') || _draggedPath;
        const dst = row.dataset.folderPath;
        if (!src || !dst) return;

        const srcDir = src.replace(/[\\/][^\\/]+$/, '');
        if (srcDir === dst) return;

        const result = await window.electronAPI?.moveFile(src, dst);
        if (!result?.ok) { StatusBar.showToast(result?.error || 'Move failed'); return; }

        if (currentFile.path === src) {
          const name = result.newPath.split(/[\\/]/).pop();
          currentFile = { name, path: result.newPath };
          StatusBar.updateFilename(name);
          StatusBar.updateChatContextFile(name);
        }

        StorageManager.expandFolder(dst);
        await setActiveFolder(sessionStorage.getItem('lastFolder'));
        restoreActiveItem();
      });
    });

    // Drop target: "Files" section header → root folder
    list.querySelectorAll('.file-list-section-header--files').forEach(header => {
      header.addEventListener('dragover', e => {
        if (!_draggedPath) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        header.classList.add('folder-row--drag-over');
      });
      header.addEventListener('dragleave', e => {
        if (!header.contains(e.relatedTarget)) header.classList.remove('folder-row--drag-over');
      });
      header.addEventListener('drop', async e => {
        e.preventDefault();
        header.classList.remove('folder-row--drag-over');
        const src = e.dataTransfer.getData('text/plain') || _draggedPath;
        const dst = sessionStorage.getItem('lastFolder');
        if (!src || !dst) return;

        const srcDir = src.replace(/[\\/][^\\/]+$/, '');
        if (srcDir === dst) return;

        const result = await window.electronAPI?.moveFile(src, dst);
        if (!result?.ok) { StatusBar.showToast(result?.error || 'Move failed'); return; }

        if (currentFile.path === src) {
          const name = result.newPath.split(/[\\/]/).pop();
          currentFile = { name, path: result.newPath };
          StatusBar.updateFilename(name);
          StatusBar.updateChatContextFile(name);
        }

        await setActiveFolder(dst);
        restoreActiveItem();
      });
    });
  }

  /* ── Set active folder ────────────────────────────────────────────── */

  async function setActiveFolder(folderPath) {
    const label = document.getElementById('header-folder-name');
    if (label) {
      // Show just the folder name; full path on hover.
      label.textContent = folderPath.split(/[\\/]/).filter(Boolean).pop() || folderPath;
      label.title = folderPath;
      label.classList.remove('is-empty', 'is-path');
    }
    localStorage.setItem('lastFolder', folderPath);
    sessionStorage.setItem('lastFolder', folderPath);

    _updateFolderToolbarButtons();
    if (typeof FolderLists !== 'undefined') FolderLists.loadFolder(folderPath);

    if (window.electronAPI?.readFolder) {
      const rootOnly = _getExplorerMode() === 'root-only';
      const result = await window.electronAPI.readFolder(folderPath, { rootOnly, withMeta: rootOnly });
      _cachedTree = result?.entries ?? [];
      await renderFileTree();
    }
  }

  async function refresh() {
    const folderPath = sessionStorage.getItem('lastFolder');
    if (folderPath) await setActiveFolder(folderPath);
  }

  /* ── Recent-folders dropdown on the header button ─────────────── */

  function initFolderDropdown() {
    const btn      = document.getElementById('header-folder-path');
    const dropdown = document.getElementById('folder-recent-dropdown');
    if (!btn || !dropdown) return;

    const FOLDER_ICON_SVG = `
      <svg width="13" height="13" viewBox="0 0 15 15" fill="none"
           xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M1.5 3.5A1 1 0 0 1 2.5 2.5h3.379a1 1 0 0 1 .707.293L7.293 4H12.5A1 1 0 0 1 13.5 5v6a1 1 0 0 1-1 1h-10A1 1 0 0 1 1.5 11V3.5Z"
              stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>
      </svg>`;

    // Parent directory of a folder, with the home directory shown as "~".
    function _shortParent(folderPath) {
      const sepIdx = Math.max(folderPath.lastIndexOf('/'), folderPath.lastIndexOf('\\'));
      const parent = sepIdx > 0 ? folderPath.slice(0, sepIdx) : folderPath;
      return parent.replace(/^(\/Users\/[^/]+|\/home\/[^/]+|[A-Za-z]:\\Users\\[^\\]+)/i, '~');
    }

    function _timeAgo(ts) {
      if (!ts) return '';
      const mins = Math.floor((Date.now() - ts) / 60000);
      if (mins < 1)  return 'now';
      if (mins < 60) return `${mins}m`;
      const hrs = Math.floor(mins / 60);
      if (hrs < 24)  return `${hrs}h`;
      const days = Math.floor(hrs / 24);
      if (days < 30) return `${days}d`;
      return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    }

    function _heading(text) {
      const h = document.createElement('div');
      h.className = 'folder-recent-heading';
      h.textContent = text;
      dropdown.appendChild(h);
    }

    const FILTER_FROM = 8;   // show the search box once there are this many recent folders

    function _populateDropdown() {
      const current = sessionStorage.getItem('lastFolder') || '';
      const folders = StorageManager.getRecentFolders();
      const recents = folders
        .filter(f => f.path !== current)
        .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      dropdown.innerHTML = '';

      if (current) {
        _heading('Current');
        const name = current.split(/[\\/]/).filter(Boolean).pop() || current;
        const row = document.createElement('div');
        row.className = 'folder-recent-item folder-recent-item--current';
        row.setAttribute('title', current);
        row.innerHTML = `
          ${FOLDER_ICON_SVG}
          <div class="folder-recent-item__text">
            <span class="folder-recent-item__name">${_escHtml(name)}</span>
            <span class="folder-recent-item__path">${_escHtml(_shortParent(current))}</span>
          </div>`;
        row.addEventListener('click', _closeDropdown);
        dropdown.appendChild(row);
      }

      _heading('Recent');

      if (!recents.length) {
        const empty = document.createElement('div');
        empty.className = 'folder-recent-empty';
        empty.textContent = 'No other recent folders';
        dropdown.appendChild(empty);
      }

      const list = document.createElement('div');
      list.className = 'folder-recent-list';

      if (recents.length >= FILTER_FROM) {
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'folder-recent-filter';
        input.placeholder = `Search ${recents.length} folders…`;
        input.setAttribute('aria-label', 'Search recent folders');
        input.spellcheck = false;
        input.addEventListener('input', () => { _renderRecents(list, recents, input.value); list.scrollTop = 0; });
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') { e.preventDefault(); list.querySelector('.folder-recent-item')?.click(); }
        });
        dropdown.appendChild(input);
      }
      dropdown.appendChild(list);
      _renderRecents(list, recents, '');

      const sep = document.createElement('div');
      sep.className = 'folder-recent-separator';
      dropdown.appendChild(sep);

      _appendAddFolder();
    }

    /** The recent folders whose name or path contains every word of the query. */
    function _renderRecents(list, recents, query) {
      const words = query.toLowerCase().split(/\s+/).filter(Boolean);
      const shown = recents.filter(f => words.every(w => f.path.toLowerCase().includes(w)));
      const nameCount = {};
      recents.forEach(f => { nameCount[f.name] = (nameCount[f.name] || 0) + 1; });
      list.innerHTML = '';

      if (!shown.length && words.length) {
        const empty = document.createElement('div');
        empty.className = 'folder-recent-empty';
        empty.textContent = 'No matching folders';
        list.appendChild(empty);
      }

      shown.forEach(item => {
        // A <div> here, not a <button> — it needs to nest the remove
        // button below, and a <button> can't legally contain another
        // <button> (the browser would silently close the outer one early).
        const row = document.createElement('div');
        row.className = 'folder-recent-item';
        row.setAttribute('role', 'menuitem');
        row.setAttribute('tabindex', '0');
        row.setAttribute('title', item.path);

        row.innerHTML = `
          ${FOLDER_ICON_SVG}
          <span class="folder-recent-item__name">${_escHtml(item.name)}${
            // Say where it is when that's what matched, or when another folder has the same name
            words.length || nameCount[item.name] > 1
              ? ` <span class="folder-recent-item__where">${_escHtml(_shortParent(item.path))}</span>` : ''}</span>
          <span class="folder-recent-item__time">${_timeAgo(item.timestamp)}</span>
          <button class="folder-recent-remove-btn" title="Remove from Recents"
                  aria-label="Remove ${_escHtml(item.name)} from recent folders">
            ${REMOVE_ICON_SVG}
          </button>`;

        const _open = async () => {
          _closeDropdown();
          // Refresh the timestamp so "opened N ago" stays accurate.
          StorageManager.addRecentItem('folder', item.path, item.name);
          await setActiveFolder(item.path);
        };

        row.addEventListener('click', (e) => {
          if (e.target.closest('.folder-recent-remove-btn')) return;
          _open();
        });
        row.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); _open(); }
        });

        row.querySelector('.folder-recent-remove-btn').addEventListener('click', (e) => {
          e.stopPropagation();
          StorageManager.removeRecentItem(item.path);
          // refresh in place: keep the dropdown open, with its search and scroll position
          recents.splice(recents.indexOf(item), 1);
          const top = list.scrollTop;
          if (recents.length) _renderRecents(list, recents, query);
          else _populateDropdown();
          list.scrollTop = top;
        });

        list.appendChild(row);
      });
    }

    function _appendAddFolder() {
      const add = document.createElement('div');
      add.className = 'folder-recent-item folder-recent-add';
      add.setAttribute('role', 'menuitem');
      add.setAttribute('tabindex', '0');
      add.innerHTML = `
        <span class="folder-recent-add__icon" aria-hidden="true">＋</span>
        <span class="folder-recent-item__name">Add folder…</span>`;
      const _addFolder = async () => {
        _closeDropdown();
        const result = await window.electronAPI?.openFolder();
        if (!result?.folderPath) return;
        SidebarManager.setExplorerVisible(true, false);
        const folderName = result.folderPath.split(/[\\/]/).filter(Boolean).pop() || result.folderPath;
        StorageManager.addRecentItem('folder', result.folderPath, folderName);
        await setActiveFolder(result.folderPath);
      };
      add.addEventListener('click', _addFolder);
      add.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); _addFolder(); }
      });
      dropdown.appendChild(add);
    }

    function _openDropdown() {
      _populateDropdown();
      dropdown.classList.remove('hidden');
      btn.setAttribute('aria-expanded', 'true');
      dropdown.querySelector('.folder-recent-filter')?.focus();
    }

    function _closeDropdown() {
      dropdown.classList.add('hidden');
      btn.setAttribute('aria-expanded', 'false');
    }

    // ↑ / ↓ move between the search box and the rows
    dropdown.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const stops = [...dropdown.querySelectorAll('.folder-recent-filter, .folder-recent-item[tabindex]')];
      const at = stops.indexOf(document.activeElement?.closest('.folder-recent-filter, .folder-recent-item'));
      const next = stops[at + (e.key === 'ArrowDown' ? 1 : -1)];
      e.preventDefault();
      next?.focus();
    });

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = !dropdown.classList.contains('hidden');
      if (isOpen) _closeDropdown();
      else _openDropdown();
    });

    document.addEventListener('click', (e) => {
      if (!dropdown.classList.contains('hidden') &&
          !dropdown.contains(e.target) &&
          e.target !== btn) {
        _closeDropdown();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !dropdown.classList.contains('hidden')) {
        _closeDropdown();
        btn.focus();
      }
    });
  }

  _updateFolderToolbarButtons();

  return {
    renderFileTree,
    setActiveFolder,
    restoreActiveItem,
    collapseAll,
    getCachedTree,
    fileExistsInTree,
    refresh,
    touchFile,
    initFolderDropdown,
    updateFolderToolbarButtons: _updateFolderToolbarButtons,
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { FileTreeManager };
}
