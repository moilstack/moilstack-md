/**
 * storageManager.js — All localStorage/IPC-backed persistence.
 * Owns: recent items, pinned files, folder collapse state.
 */

const StorageManager = (() => {

  const RECENT_ITEMS_KEY  = 'recentItems';
  const RECENT_MAX        = 10;    // files
  const RECENT_FOLDER_MAX = 100;   // folders have their own limit, so opening files never drops one
  const FOLDER_COLLAPSE_KEY = 'folderTreeCollapsed';

  /* ── Recent Items ─────────────────────────────────────────────────── */

  function getRecentItems() {
    try { return JSON.parse(localStorage.getItem(RECENT_ITEMS_KEY) || '[]'); }
    catch { return []; }
  }

  /** Keep the first RECENT_MAX files and the most recently opened RECENT_FOLDER_MAX folders. */
  function _capRecent(items) {
    const keep = new Set([
      ...items.filter(i => i.type !== 'folder').slice(0, RECENT_MAX),
      ...items.filter(i => i.type === 'folder')
        .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)).slice(0, RECENT_FOLDER_MAX),
    ]);
    return items.filter(i => keep.has(i));
  }

  // Re-opening an already-tracked item refreshes its name/preview/timestamp
  // in place — it does NOT jump to the top. Only brand-new items are
  // inserted (at the top); list position otherwise stays stable.
  function addRecentItem(type, itemPath, name, preview) {
    let items = getRecentItems();
    const idx = items.findIndex(i => i.path === itemPath);
    if (idx !== -1) {
      items[idx] = { ...items[idx], name, preview, timestamp: Date.now() };
    } else {
      items.unshift({ type, path: itemPath, name, preview, timestamp: Date.now() });
      items = _capRecent(items);
    }
    localStorage.setItem(RECENT_ITEMS_KEY, JSON.stringify(items));
  }

  function clearRecentItems() {
    localStorage.removeItem(RECENT_ITEMS_KEY);
  }

  function removeRecentItem(itemPath) {
    const items = getRecentItems().filter(i => i.path !== itemPath);
    localStorage.setItem(RECENT_ITEMS_KEY, JSON.stringify(items));
  }

  /** A file moved on disk: keep its Recent Files entry, at the new path. */
  function moveRecentItem(oldPath, newPath) {
    const items = getRecentItems().map(i => i.path === oldPath ? { ...i, path: newPath } : i);
    localStorage.setItem(RECENT_ITEMS_KEY, JSON.stringify(items));
  }

  /** A folder was renamed or moved: follow it in Recent Files and the collapse state. */
  function moveFolderPaths(oldDir, newDir) {
    const remap = p => p === oldDir || p.startsWith(oldDir + '/') || p.startsWith(oldDir + '\\')
      ? newDir + p.slice(oldDir.length) : p;
    const items = getRecentItems().map(i => ({ ...i, path: remap(i.path) }));
    localStorage.setItem(RECENT_ITEMS_KEY, JSON.stringify(items));
    const map = Object.fromEntries(Object.entries(_getCollapseMap()).map(([p, v]) => [remap(p), v]));
    localStorage.setItem(FOLDER_COLLAPSE_KEY, JSON.stringify(map));
  }

  function getRecentFolders() {
    return getRecentItems().filter(i => i.type === 'folder');
  }

  /* ── Pinned Files ─────────────────────────────────────────────────── */

  async function getPinnedForFolder(folderPath) {
    return window.electronAPI?.pins.get(folderPath) ?? [];
  }

  async function togglePinFile(folderPath, filePath) {
    return window.electronAPI?.pins.toggle(folderPath, filePath) ?? false;
  }

  /* ── Folder Collapse State ────────────────────────────────────────── */

  function _getCollapseMap() {
    try { return JSON.parse(localStorage.getItem(FOLDER_COLLAPSE_KEY) || '{}'); }
    catch { return {}; }
  }

  function isFolderCollapsed(folderPath) {
    return !!_getCollapseMap()[folderPath];
  }

  function toggleFolderCollapse(folderPath) {
    const map = _getCollapseMap();
    if (map[folderPath]) delete map[folderPath];
    else map[folderPath] = true;
    localStorage.setItem(FOLDER_COLLAPSE_KEY, JSON.stringify(map));
  }

  /** Remove a folder from the collapsed set (used after a file drop). */
  function expandFolder(folderPath) {
    const map = _getCollapseMap();
    delete map[folderPath];
    localStorage.setItem(FOLDER_COLLAPSE_KEY, JSON.stringify(map));
  }

  /**
   * Mark every folder in the given tree as collapsed.
   * @param {Array} entries  Root-level file-tree entries (_cachedTree).
   */
  function collapseAllFolders(entries) {
    if (!entries) return;
    const map = {};
    function markAll(ents) {
      for (const e of ents) {
        if (e.type === 'folder') {
          map[e.path] = true;
          if (e.children) markAll(e.children);
        }
      }
    }
    markAll(entries);
    localStorage.setItem(FOLDER_COLLAPSE_KEY, JSON.stringify(map));
  }

  return {
    getRecentItems,
    addRecentItem,
    moveRecentItem,
    moveFolderPaths,
    removeRecentItem,
    clearRecentItems,
    getRecentFolders,
    getPinnedForFolder,
    togglePinFile,
    isFolderCollapsed,
    toggleFolderCollapse,
    expandFolder,
    collapseAllFolders,
    FOLDER_COLLAPSE_KEY,
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { StorageManager };
}
