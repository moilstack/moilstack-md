/**
 * scratchNotes.js — the Scratchpad as a grid of quick-note cards.
 *
 * Clicking "Scratchpad" in Recent Files opens a view over the editor with
 * one card per note: a title (the first line) and a few rendered lines.
 * Clicking a card expands it full-width with Copy, Copy as Markdown, Edit,
 * Save as file…, Pin and Delete. Edit loads the note into the normal
 * untitled editor buffer, so every editor feature works on it; typing there
 * keeps the note up to date.
 *
 * Notes live in <userData>/backups/scratch-notes.json (main process,
 * notes:read / notes:write), never in the user's folders. The untitled
 * draft still works as before; it is simply "the note being edited".
 */

const ScratchNotes = (() => {

  const EDITING_KEY = 'scratchEditingId'
  const PREVIEW_CHARS = 600
  const SAVE_DELAY = 400

  let _tools
  let _notes = []
  let _loaded = false
  let _editingId = null
  let _expandedId = null
  let _view = null
  let _modal = null              // full-note dialog over the grid
  let _bar = null                // bar above the editor while a note is being edited
  let _saveTimer = null
  let _inputTimer = null

  /* ── Helpers ── */

  const _esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]))
  const _newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
  const _byId = id => _notes.find(n => n.id === id)
  const _isLiveUntitled = () => typeof currentFile !== 'undefined' && !currentFile.path
  const _isShown = () => !!_view && !_view.classList.contains('hidden')
  const _blank = t => !t || !t.trim() || t === window.SCRATCHPAD_TEMPLATE

  /** Card title: the first non-empty line without Markdown heading / list markers. */
  function _title(text) {
    const line = (text || '').split('\n').find(l => l.trim()) || ''
    return line.replace(/^\s*(#{1,6}\s+|[-*+]\s+(\[[ xX]\]\s+)?|\d+\.\s+|>\s*)/, '').replace(/[*_`]/g, '').trim() || 'Untitled note'
  }

  /** Everything after the title line. */
  function _body(text) {
    const lines = (text || '').split('\n')
    const i = lines.findIndex(l => l.trim())
    return i < 0 ? '' : lines.slice(i + 1).join('\n').trim()
  }

  function _ago(ts) {
    const s = Math.max(0, (Date.now() - ts) / 1000)
    if (s < 60) return 'just now'
    if (s < 3600) return `${Math.floor(s / 60)}m ago`
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`
    if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`
    return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  }

  // parseMarkdown escapes raw text before adding tags, so its output is safe to insert
  const _md = text => (typeof MarkdownRenderer !== 'undefined' ? MarkdownRenderer.parseMarkdown(text) : _esc(text))
    .replace(/ data-line(-end)?="[^"]*"/g, '')

  /* ── Storage ── */

  async function _load() {
    const res = await window.electronAPI?.notes?.read?.()
    _notes = res?.notes || []
    try { _editingId = localStorage.getItem(EDITING_KEY) } catch { _editingId = null }
    if (_editingId && !_byId(_editingId)) _setEditing(null)

    // First run with notes: the existing Scratchpad text becomes the first card
    if (res && !res.exists) {
      const draft = SaveManager.getDraft()
      if (!_blank(draft)) {
        const n = { id: _newId(), text: draft, updated: Date.now(), pinned: false }
        _notes.push(n)
        _setEditing(n.id)
      }
      _saveNow()
    }

    // Launch opens a fresh page, not the last note: keep any leftover
    // Scratchpad text as a card, then let go of the draft.
    const draft = SaveManager.getDraft()
    if (!_blank(draft) && !_notes.some(n => n.text === draft)) {
      _notes.push({ id: _newId(), text: draft, updated: Date.now(), pinned: false })
      _saveNow()
    }
    if (SaveManager.hasDraft()) SaveManager.clearDraft()   // also clears the editing note
    _loaded = true
  }

  function _save() {
    clearTimeout(_saveTimer)
    _saveTimer = setTimeout(_saveNow, SAVE_DELAY)
  }

  function _saveNow() {
    clearTimeout(_saveTimer)
    _saveTimer = null
    window.electronAPI?.notes?.write?.(_notes)
  }

  function _setEditing(id) {
    _editingId = id
    try { id ? localStorage.setItem(EDITING_KEY, id) : localStorage.removeItem(EDITING_KEY) } catch { /* ignore */ }
    _updateBar()
  }

  /* ── "Back to Scratchpad" bar above the editor ── */

  function _buildBar() {
    _bar = document.createElement('div')
    _bar.className = 'scratch-bar hidden'
    _bar.innerHTML = `
      <button type="button" class="scratch-bar__back" title="Back to the Scratchpad (Esc)">
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M7.5 2.5 4 6l3.5 3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
        Scratchpad
      </button>
      <span class="scratch-bar__sep">/</span>
      <span class="scratch-bar__title"></span>
      <span class="scratch-bar__status">Saved automatically</span>
      <span class="scratch-view__spacer"></span>
      <button type="button" class="scratch-btn" data-bar="copy" title="Copy the Markdown source">Copy</button>
      <button type="button" class="scratch-btn" data-bar="save" title="Save this note as a file in a folder">Save as file…</button>
      <button type="button" class="scratch-btn scratch-btn--primary" data-bar="done" title="Back to the Scratchpad">Done</button>`
    document.getElementById('editorArea')?.before(_bar)
    // Back to the grid (not the note dialog), with the note's card highlighted
    const back = () => { const id = _editingId; open().then(() => _flash(id)) }
    _bar.querySelector('.scratch-bar__back').addEventListener('click', back)
    _bar.querySelector('[data-bar="done"]').addEventListener('click', back)
    _bar.querySelector('[data-bar="copy"]').addEventListener('click', () => { _syncFromEditor(); const n = _byId(_editingId); if (n) _copy(n, true) })
    _bar.querySelector('[data-bar="save"]').addEventListener('click', () => { _syncFromEditor(); const n = _byId(_editingId); if (n) _saveAsFile(n) })
  }

  /** Show the bar while the untitled buffer is a note, with its current title. */
  function _updateBar() {
    if (!_bar) { if (!document.getElementById('editorArea')) return; _buildBar() }
    const n = _editingId && _byId(_editingId)
    const show = !!n && _isLiveUntitled()
    _bar.classList.toggle('hidden', !show)
    if (show) _bar.querySelector('.scratch-bar__title').textContent = _title(n.text)
  }

  /** Copy the live untitled buffer into the note it belongs to (or start one). */
  function _syncFromEditor() {
    if (!_loaded || !_isLiveUntitled() || typeof mdEditor === 'undefined' || !mdEditor) return
    const text = mdEditor.value
    const n = _editingId && _byId(_editingId)
    if (n) {
      if (n.text !== text) { n.text = text; n.updated = Date.now(); _save(); _updateBar() }
    } else if (!_blank(text)) {
      const fresh = { id: _newId(), text, updated: Date.now(), pinned: false }
      _notes.push(fresh)
      _setEditing(fresh.id)
      _save()
    }
  }

  /* ── Actions ── */

  async function _edit(id) {
    const n = _byId(id)
    if (!n) return
    _syncFromEditor()                    // keep the note being edited now
    _setEditing(id)
    SaveManager.setDraft(n.text)
    close()
    await window.restoreDraftFile?.(n.text)
    _updateBar()
    // Edit means edit: leave preview-only mode (split view is kept as is)
    if (typeof currentMode !== 'undefined' && currentMode === 'preview') setMode('edit')
    mdEditor?.focus()
  }

  function _newNote(text = '') {
    const n = { id: _newId(), text, updated: Date.now(), pinned: false }
    _notes.push(n)
    _saveNow()
    return n
  }

  async function _pasteAsNote() {
    let text = ''
    try { text = await navigator.clipboard.readText() } catch { /* not allowed */ }
    if (!text.trim()) { StatusBar.showToast('The clipboard has no text to paste.'); return }
    const n = _newNote(text)
    _render()
    _flash(n.id)
    StatusBar.showToast('Pasted as a new note.')
  }

  async function _copy(n, asMarkdown) {
    let text = n.text
    if (!asMarkdown) {
      const tmp = document.createElement('div')
      tmp.innerHTML = _md(n.text)
      tmp.querySelectorAll('.code-copy-btn').forEach(b => b.remove())
      text = tmp.innerText.trim()
    }
    try {
      await navigator.clipboard.writeText(text)
      StatusBar.showToast(asMarkdown ? 'Copied as Markdown.' : 'Copied.')
    } catch {
      StatusBar.showToast('Could not copy to the clipboard.')
    }
  }

  async function _saveAsFile(n) {
    if (!n.text.trim()) { StatusBar.showToast('This note is empty.'); return }
    const folder = sessionStorage.getItem('lastFolder') || null
    const result = await window.electronAPI?.newFile(SaveManager.suggestFilename(n.text), folder)
    if (!result?.filePath) return
    const res = await window.electronAPI.writeFile(result.filePath, n.text)
    if (!res?.ok) { StatusBar.showToast(res?.error || 'Save failed.'); return }
    const name = result.filePath.split(/[\\/]/).pop()
    StorageManager.addRecentItem('file', result.filePath, name, SaveManager.extractFirstLine(n.text))
    if (typeof FileTreeManager !== 'undefined') FileTreeManager.refresh?.()
    RecentsPanel.render()
    StatusBar.showToast(`Saved as "${name}". The note stays in the Scratchpad.`)
  }

  function _delete(n) {
    const i = _notes.indexOf(n)
    if (i < 0) return
    _notes.splice(i, 1)
    if (_expandedId === n.id) _expandedId = null
    const wasEditing = _editingId === n.id
    if (wasEditing) {
      _setEditing(null)
      // Its text is still in the editor buffer — start that over too
      if (_isLiveUntitled()) window.discardLiveUntitledDraft?.()
      else SaveManager.clearDraft()
    }
    _saveNow()
    _render()
    StatusBar.showToast('Note deleted.', {
      action: { label: 'Undo', onClick: () => { _notes.splice(i, 0, n); _saveNow(); _render() } },
    })
  }

  /* ── View ── */

  function _build() {
    _view = document.createElement('div')
    _view.className = 'scratch-view hidden'
    _view.setAttribute('role', 'region')
    _view.setAttribute('aria-label', 'Scratchpad')
    _view.tabIndex = -1
    _view.innerHTML = `
      <div class="scratch-view__inner">
        <div class="scratch-view__header">
          <h1 class="scratch-view__title">Scratchpad</h1>
          <span class="scratch-view__hint">Quick notes, kept automatically — never saved to your folders</span>
        </div>
        <div class="scratch-grid"></div>
      </div>`
    document.querySelector('.main-content').append(_view)

    // New / Paste live in the unified header toolbar (shown only while the
    // Scratchpad is open — see .header-scratch-tools in styles.css)
    _tools = document.createElement('div')
    _tools.className = 'header-scratch-tools'
    _tools.innerHTML = `
      <button type="button" class="header-pill-btn header-pill-btn--primary scratch-new" title="New note">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
        <span>New note</span>
      </button>
      <button type="button" class="header-pill-btn scratch-paste" title="Paste clipboard as a new note">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="3" width="8" height="4" rx="1"/><path d="M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2"/></svg>
        <span>Paste as note</span>
      </button>`
    ;(document.querySelector('.app-header__doc') || _view.querySelector('.scratch-view__header')).append(_tools)

    _tools.querySelector('.scratch-new').addEventListener('click', () => _edit(_newNote().id))
    _tools.querySelector('.scratch-paste').addEventListener('click', _pasteAsNote)
    _view.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      if (_expandedId) _closeModal(); else close()
    })

    const grid = _view.querySelector('.scratch-grid')
    grid.addEventListener('click', e => {
      const card = e.target.closest('[data-id]')
      const btn = e.target.closest('[data-act]')
      const n = card && _byId(card.dataset.id)
      if (!n) return
      if (btn) {
        e.stopPropagation()
        if (btn.dataset.act === 'delete') _delete(n)
        else if (btn.dataset.act === 'short') {
          if (_short(n)) { _cardText.has(n.id) ? _cardText.delete(n.id) : _cardText.add(n.id); _render() }   // flip summary ⇄ text
          else _summarize(n, { showOnCard: true })
        }
        return
      }
      if (!e.target.closest('a, .code-copy-btn')) _openModal(card.dataset.id)
    })
    grid.addEventListener('keydown', e => {
      if ((e.key !== 'Enter' && e.key !== ' ') || e.target.tagName === 'BUTTON') return
      const card = e.target.closest('[data-id]')
      if (card) { e.preventDefault(); _openModal(card.dataset.id) }
    })

    // ── Note modal: the full note over a dimmed grid ──
    _modal = document.createElement('div')
    _modal.className = 'scratch-modal hidden'
    _modal.innerHTML = '<div class="scratch-modal__panel" role="dialog" aria-modal="true" tabindex="-1"></div>'
    _view.after(_modal)
    _modal.addEventListener('mousedown', e => { if (e.target === _modal) _closeModal() })
    _modal.addEventListener('click', e => {
      const btn = e.target.closest('[data-act]')
      const n = _byId(_expandedId)
      if (!btn || !n) return
      const act = btn.dataset.act
      if (act === 'copy') _copy(n, false)
      else if (act === 'copy-md') _copy(n, true)
      else if (act === 'edit') { _closeModal(false); _edit(n.id) }
      else if (act === 'save') _saveAsFile(n)
      else if (act === 'pin') { n.pinned = !n.pinned; _saveNow(); _render() }
      else if (act === 'delete') { _closeModal(false); _delete(n) }
      else if (act === 'collapse') _closeModal()
      else if (act === 'short') _summarize(n, { force: !!_short(n) })
      else if (act === 'prev') _step(-1)
      else if (act === 'next') _step(1)
    })
    _modal.addEventListener('dblclick', e => {
      if (e.target.closest('.scratch-modal__body') && !e.target.closest('a, button')) { const id = _expandedId; _closeModal(false); _edit(id) }
    })
    _modal.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); _closeModal() }
      else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.target.closest('input, textarea, [contenteditable]')) {
        e.preventDefault(); _step(e.key === 'ArrowLeft' ? -1 : 1)
      } else if (e.key === 'Tab') {             // keep focus inside the dialog
        const f = [..._modal.querySelectorAll('button, a[href]')]
        if (!f.length) return
        const first = f[0], last = f[f.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    })
  }

  /** Scroll a card into view, focus it and pulse its border briefly. */
  function _flash(id) {
    const card = id && _view?.querySelector(`.scratch-card[data-id="${id}"]`)
    if (!card) return
    card.scrollIntoView({ block: 'nearest' })
    card.focus({ preventScroll: true })
    card.classList.remove('scratch-card--flash'); void card.offsetWidth
    card.classList.add('scratch-card--flash')
    card.addEventListener('animationend', () => card.classList.remove('scratch-card--flash'), { once: true })
  }

  /* ── In short (AI summary, on demand) ── */

  const _busy = new Set()       // note ids being summarized
  const _cardText = new Set()   // cards switched back to their text (this session); others show their summary

  /** The note's summary, if it still matches the note's text. */
  function _short(n) {
    return n.short && typeof InShort !== 'undefined' && n.short.hash === InShort.hash(n.text) ? n.short.text : null
  }

  async function _summarize(n, { showOnCard = false, force = false } = {}) {
    if (typeof InShort === 'undefined' || _busy.has(n.id)) return
    if (!force && _short(n)) { if (showOnCard) _cardText.delete(n.id); _render(); return }
    if (!InShort.hasModel()) { StatusBar.showToast('Set up an AI model in Settings → AI to use In short.'); return }
    if (!await InShort.confirmIfSecrets(n.text)) return
    _busy.add(n.id); if (showOnCard) _cardText.delete(n.id)
    _render()
    try {
      const text = await InShort.summarize(n.text, _title(n.text))
      n.short = { hash: InShort.hash(n.text), text }
      _saveNow()
    } catch (err) {
      StatusBar.showToast(`Couldn't summarize: ${err.message || err}`)
    } finally {
      _busy.delete(n.id)
      _render()
    }
  }

  function _sorted() {
    return [..._notes].sort((a, b) => (b.pinned - a.pinned) || (b.updated - a.updated))
  }

  function _openModal(id) {
    if (!_byId(id)) return
    _expandedId = id
    _render()
  }

  function _closeModal(restoreFocus = true) {
    const id = _expandedId
    _expandedId = null
    _render()
    if (restoreFocus) _view?.querySelector(`.scratch-card[data-id="${id}"]`)?.focus()
  }

  function _step(dir) {
    const list = _sorted()
    const i = list.findIndex(n => n.id === _expandedId)
    const next = list[i + dir]
    if (next) _openModal(next.id)
  }

  const PIN_SVG = `<svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 2h4l-.5 4 2.5 2.5H4L6.5 6 6 2ZM8 8.5V14" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"/></svg>`

  const _svg = d => `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`
  const ICON = {
    copy:  _svg('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>'),
    md:    _svg('<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M6 15V9l2.5 3L11 9v6M16 9v6m-2-2 2 2 2-2"/>'),
    save:  _svg('<path d="M12 4v11m-4-4 4 4 4-4"/><path d="M5 19h14"/>'),
    pin:   _svg('<path d="M9 3h6l-1 6 3 3H7l3-3-1-6ZM12 12v9"/>'),
    trash: _svg('<path d="M4 7h16M10 11v6m4-6v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>'),
    edit:  _svg('<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>'),
    close: _svg('<path d="M6 6l12 12M18 6 6 18"/>'),
    spark: _svg('<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z"/>'),
    prev:  _svg('<path d="m15 6-6 6 6 6"/>'),
    next:  _svg('<path d="m9 6 6 6-6 6"/>'),
  }
  const _tool = (act, label, icon, on = false, cls = '') =>
    `<button type="button" class="scratch-tool ${cls}${on ? ' is-on' : ''}" data-act="${act}" title="${label}" aria-label="${label}"${act === 'pin' ? ` aria-pressed="${on}"` : ''}>${icon}</button>`

  function _badges(n) {
    const editing = n.id === _editingId && _isLiveUntitled()
    return (n.pinned ? `<span class="scratch-card__pin" title="Pinned">${PIN_SVG}</span>` : '')
      + (editing ? '<span class="scratch-card__badge">Editing</span>' : '')
  }

  function _cardHTML(n) {
    const body = _body(n.text).slice(0, PREVIEW_CHARS)
    const short = _short(n)
    return `
      <article class="scratch-card${short ? ' scratch-card--short' : ''}" data-id="${n.id}" tabindex="0" title="Click to open">
        <div class="scratch-card__head"><h3 class="scratch-card__title">${_esc(_title(n.text))}</h3>${_badges(n)}
          <div class="scratch-card__quick">
            ${_tool('short', !short ? 'In short — summarize with AI' : _cardText.has(n.id) ? 'Show In short' : 'Show the note', ICON.spark, !!short, 'scratch-tool--sm')}
            ${_tool('delete', 'Delete note', ICON.trash, false, 'scratch-tool--sm scratch-tool--danger')}
          </div>
        </div>
        ${_busy.has(n.id)
          ? '<div class="scratch-card__summary is-loading"><span class="in-short__shimmer"></span><span class="in-short__shimmer in-short__shimmer--short"></span></div>'
          : short && !_cardText.has(n.id)
            ? `<div class="scratch-card__summary" data-summary="${n.id}"></div>`
            : `<div class="scratch-card__preview preview-content">${body ? _md(body) : '<p class="scratch-card__empty">Empty note</p>'}</div>`}
        <div class="scratch-card__foot">${_ago(n.updated)}</div>
      </article>`
  }

  function _modalHTML(n, i, total) {
    return `
      <header class="scratch-modal__head">
        <h2 class="scratch-modal__title" id="scratch-modal-title">${_esc(_title(n.text))}</h2>${_badges(n)}
        <span class="scratch-view__spacer"></span>
        <div class="scratch-card__actions">
          <div class="scratch-tools" role="toolbar" aria-label="Note actions">
            ${_tool('short', _short(n) ? 'Summarize again' : 'In short — summarize with AI', ICON.spark, !!_short(n))}
            ${_tool('copy', 'Copy text', ICON.copy)}
            ${_tool('copy-md', 'Copy as Markdown', ICON.md)}
            ${_tool('save', 'Save as file…', ICON.save)}
            ${_tool('pin', n.pinned ? 'Unpin' : 'Pin to top', ICON.pin, n.pinned)}
            <span class="scratch-tools__sep" aria-hidden="true"></span>
            ${_tool('delete', 'Delete note', ICON.trash, false, 'scratch-tool--danger')}
          </div>
          <button type="button" class="scratch-btn scratch-btn--primary" data-act="edit" title="Open in the editor (or double-click the note)">${ICON.edit}<span>Edit</span></button>
          ${_tool('collapse', 'Close (Esc)', ICON.close)}
        </div>
      </header>
      ${_busy.has(n.id) || _short(n) ? `
      <div class="in-short scratch-modal__short${_busy.has(n.id) ? ' in-short--loading' : ''}" role="note">
        <div class="in-short__head"><span class="in-short__icon" aria-hidden="true">✨</span><span class="in-short__title">In short</span></div>
        <div class="in-short__body" data-summary="${n.id}">${_busy.has(n.id) ? '<span class="in-short__shimmer"></span><span class="in-short__shimmer in-short__shimmer--short"></span>' : ''}</div>
      </div>` : ''}
      <div class="scratch-modal__body preview-content">${n.text.trim() ? _md(n.text) : '<p class="scratch-card__empty">Empty note — click Edit to write.</p>'}</div>
      <footer class="scratch-modal__foot">
        <span>Updated ${_ago(n.updated)}</span>
        <span class="scratch-view__spacer"></span>
        ${_tool('prev', 'Previous note (←)', ICON.prev, false, i <= 0 ? 'is-disabled' : '')}
        <span class="scratch-modal__count">${i + 1} / ${total}</span>
        ${_tool('next', 'Next note (→)', ICON.next, false, i >= total - 1 ? 'is-disabled' : '')}
      </footer>`
  }

  function _render() {
    if (!_view) return
    const grid = _view.querySelector('.scratch-grid')
    const sorted = _sorted()
    grid.innerHTML = sorted.length
      ? sorted.map(_cardHTML).join('')
      : `<div class="scratch-empty">
           <p>No notes yet.</p>
           <p>Use <b>+ New note</b> to write, or <b>Paste as note</b> to drop in whatever you copied.</p>
         </div>`
    const fill = root => root.querySelectorAll('[data-summary]').forEach(el => {
      const n = _byId(el.dataset.summary), t = n && _short(n)
      if (t) InShort.renderSummary(el, t)
    })
    fill(grid)
    const i = sorted.findIndex(n => n.id === _expandedId)
    if (i < 0) { _expandedId = null; _modal.classList.add('hidden'); _view.inert = false; return }
    const panel = _modal.firstElementChild
    const wasOpen = !_modal.classList.contains('hidden')
    panel.innerHTML = _modalHTML(sorted[i], i, sorted.length)
    panel.setAttribute('aria-labelledby', 'scratch-modal-title')
    fill(panel)
    _modal.classList.remove('hidden')
    _view.inert = true
    if (!wasOpen || !panel.contains(document.activeElement)) panel.focus()
  }

  /* ── Public ── */

  async function open() {
    if (!_loaded) await _load()
    _syncFromEditor()
    if (!_view) _build()
    if (typeof FolderLists !== 'undefined') FolderLists.hideAllExcept(null)
    if (typeof WelcomeScreen !== 'undefined') WelcomeScreen.hideWelcomeScreen()
    _render()
    _view.classList.remove('hidden')
    if (!_expandedId && !_view.contains(document.activeElement)) _view.focus({ preventScroll: true })   // keeps Esc working without highlighting a button
  }

  function close() {
    if (_expandedId) { _expandedId = null; _modal?.classList.add('hidden'); if (_view) _view.inert = false }
    _view?.classList.add('hidden')
    _updateBar()
  }

  /** The untitled buffer was reset or discarded: it no longer belongs to a note. */
  function detach() { _setEditing(null) }

  async function init() {
    await _load()
    _updateBar()
    // Esc in the editor of a note goes back to the Scratchpad (unless something else uses it)
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || e.defaultPrevented || _isShown() || !_bar || _bar.classList.contains('hidden')) return
      if (document.querySelector('.label-modal-overlay:not(.hidden), .settings-overlay:not(.hidden), .quick-edit')) return
      if (document.activeElement !== mdEditor && !document.getElementById('editorArea')?.contains(document.activeElement)) return
      e.preventDefault()
      _bar.querySelector('.scratch-bar__back').click()
    })
    if (typeof mdEditor !== 'undefined' && mdEditor) {
      mdEditor.addEventListener('input', () => {
        clearTimeout(_inputTimer)
        _inputTimer = setTimeout(_syncFromEditor, SAVE_DELAY)
      })
    }
    // Last edits before quitting
    window.addEventListener('beforeunload', () => { _syncFromEditor(); if (_saveTimer) _saveNow() })
  }

  return { init, open, close, detach, isShown: () => _isShown(), refreshBar: () => _updateBar() }
})()

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ScratchNotes }
}
