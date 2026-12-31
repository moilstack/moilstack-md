/**
 * AI Config Manager — renderer-side controller.
 *
 * Manages the Settings modal (AI Config section) and the model-picker
 * dropdown in the chat header. All persistence is delegated to the main
 * process via window.electronAPI.aiConfig / window.electronAPI.ollama.
 *
 * Exposed as window.AIConfigManager for DOMContentLoaded wiring.
 */

const AIConfigManager = (() => {

  /* ── State ─────────────────────────────────────────────────────────── */
  let models    = []   // cached model array from IPC
  let editingId = null // null = adding new; string = editing existing

  /* ── Tiny HTML-escape (avoids coupling to index.js's escapeHtml) ───── */
  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
  }

  /* ══════════════════════════════════════════════════════════════════════
     Init
     ════════════════════════════════════════════════════════════════════ */

  async function init() {
    await loadModels()
    applyActiveModel()
    _initEditorFont()
    _wireEvents()
  }

  /* ══════════════════════════════════════════════════════════════════════
     Model loading / active-model tracking
     ════════════════════════════════════════════════════════════════════ */

  async function loadModels() {
    try {
      models = await window.electronAPI.aiConfig.list()
    } catch (e) {
      console.error('[AIConfig] Failed to load models:', e)
      models = []
    }
  }

  /**
   * Return the currently "active" model:
   *   1. The model whose id is stored in localStorage as 'activeModelId'
   *   2. The model flagged is_default in the config
   *   3. The first model in the list
   *   4. null (no models configured)
   */
  function getActiveModel() {
    const savedId = localStorage.getItem('activeModelId')
    if (savedId) {
      const found = models.find(m => m.id === savedId)
      if (found) return found
    }
    return models.find(m => m.is_default) || models[0] || null
  }

  /** Update the model-badge label in the chat header and toggle the AI welcome screen. */
  function applyActiveModel() {
    const model = getActiveModel()

    // Update the model badge text in the chat header
    const label = document.getElementById('activeModelLabel')
    if (label) {
      if (model) {
        const missing = _validateModel(model)
        label.textContent = model.label + (missing.length ? ' ⚠' : '')
        label.title = missing.length ? `Missing: ${missing.join(', ')}` : ''
      } else {
        label.textContent = 'No model'
        label.title = ''
      }
    }

    // Show the welcome / no-model screen when nothing is configured
    _applyWelcomeScreen()
  }

  /**
   * Show the AI welcome screen when no models are configured;
   * hide it (and restore normal chat interaction) when at least one exists.
   */
  function _applyWelcomeScreen() {
    const screen    = document.getElementById('aiWelcomeScreen')
    const inputArea = document.querySelector('.chat-input-area')
    const clearBtn  = document.getElementById('btn-clear-chat')
    const pickerBtn = document.getElementById('btnModelPicker')

    const hasModels = models.length > 0

    if (screen)    screen.classList.toggle('hidden', hasModels)
    if (inputArea) inputArea.classList.toggle('hidden', !hasModels)
    if (clearBtn)  clearBtn.classList.toggle('hidden', !hasModels)
    if (pickerBtn) {
      // Keep picker visible but dim it when no models are available
      pickerBtn.disabled = !hasModels
      pickerBtn.style.opacity = hasModels ? '' : '0.45'
    }
  }

  /* ══════════════════════════════════════════════════════════════════════
     Settings modal — open / close / render
     ════════════════════════════════════════════════════════════════════ */

  async function openSettings() {
    await loadModels()
    _renderModelList()
    document.getElementById('settingsOverlay').classList.remove('hidden')
  }

  function closeSettings() {
    document.getElementById('settingsOverlay').classList.add('hidden')
  }

  /** Render the list of model cards inside #modelConfigList. */
  function _renderModelList() {
    const list = document.getElementById('modelConfigList')
    if (!list) return

    if (!models.length) {
      list.innerHTML = '<p class="model-list-empty">No models configured yet. Click <strong>Add Model</strong> to get started.</p>'
      return
    }

    list.innerHTML = models.map(m => {
      const missing     = _validateModel(m)
      const incomplete  = missing.length > 0
      const missingText = `Missing: ${missing.join(', ')}`

      return `
      <div class="model-card${incomplete ? ' model-card--incomplete' : ''}">
        <div class="model-card-top">
          <div class="model-card-info">
            <span class="model-card-label">${esc(m.label)}</span>
            <span class="type-badge type-badge--${esc(m.type)}">${m.type.toUpperCase()}</span>
            ${m.is_default ? '<span class="default-badge">default</span>' : ''}
            ${incomplete ? `<span class="config-warning-badge" title="${esc(missingText)}">⚠ Incomplete</span>` : ''}
          </div>
          <div class="model-card-actions">
            ${!m.is_default
              ? `<button class="model-action-btn" data-action="set-default" data-id="${esc(m.id)}" title="Set as default">★</button>`
              : ''}
            <button class="model-action-btn" data-action="edit"   data-id="${esc(m.id)}" title="Edit">✎</button>
            <button class="model-action-btn model-action-btn--danger" data-action="delete" data-id="${esc(m.id)}" title="Delete">🗑</button>
          </div>
        </div>
        <div class="model-card-detail">${_modelDetail(m)}</div>
        ${incomplete ? `<div class="model-card-warning">${esc(missingText)}</div>` : ''}
      </div>
    `
    }).join('')
  }

  /**
   * Check whether a model config has everything it needs to actually work,
   * given the fields each type's request handler in ipc.js reads from.
   * @param {object} m  A model config (as returned by ai-config:list).
   * @returns {string[]} Human-readable list of missing pieces; empty = OK.
   */
  function _validateModel(m) {
    const missing = []
    if (m.type === 'ollama') {
      if (!m.model_name) missing.push('Model name (click Detect while editing)')
    } else if (m.type === 'api') {
      if (!m.base_url)   missing.push('Base URL')
      if (!m.model_name) missing.push('Model name')
      if (!m.api_key)    missing.push('API key')
    } else if (m.type === 'anthropic') {
      if (!m.model_name) missing.push('Model name')
      if (!m.api_key)    missing.push('Anthropic API key')
    } else if (m.type === 'cli') {
      if (!m.executable) missing.push('Executable name')
      if (!m.model_name) missing.push('Model name')
    }
    return missing
  }

  /** One-line summary of the model's key property (base URL / model name). */
  function _modelDetail(m) {
    if (m.type === 'ollama' || m.type === 'api' || m.type === 'anthropic') {
      const parts = [m.base_url, m.model_name].filter(Boolean)
      return parts.map(esc).join(' · ')
    }
    if (m.type === 'cli') {
      const parts = [m.executable, m.model_name].filter(Boolean)
      return parts.map(esc).join(' · ')
    }
    return ''
  }

  /* ══════════════════════════════════════════════════════════════════════
     Add / Edit modal
     ════════════════════════════════════════════════════════════════════ */

  function openAdd() {
    editingId = null
    _resetModalForm()
    document.getElementById('modelModalTitle').textContent = 'Add Model'
    document.querySelectorAll('input[name="modelType"]').forEach(r => {
      r.disabled = false
    })
    document.getElementById('typeSelectorGroup').classList.remove('hidden')
    document.getElementById('modelModalOverlay').classList.remove('hidden')
  }

  function openEdit(id) {
    const model = models.find(m => m.id === id)
    if (!model) return

    editingId = id
    document.getElementById('modelModalTitle').textContent = 'Edit Model'

    // Lock type to current value (cannot change after creation)
    document.querySelectorAll('input[name="modelType"]').forEach(r => {
      r.checked  = r.value === model.type
      r.disabled = true
    })
    // Hide type selector row when editing (type is fixed)
    document.getElementById('typeSelectorGroup').classList.add('hidden')

    document.getElementById('modelLabel').value      = model.label      || ''
    document.getElementById('modelIsDefault').checked = !!model.is_default

    _updateTypeHint(model.type)

    if (model.type === 'ollama') {
      _showFields('ollama')
      document.getElementById('modelBaseUrl').value = model.base_url || 'http://localhost:11434'
      document.getElementById('modelOllamaApiKey').value = model.api_key || ''
      const sel = document.getElementById('modelName')
      sel.innerHTML = ''
      if (model.model_name) {
        const opt = document.createElement('option')
        opt.value       = model.model_name
        opt.textContent = model.model_name
        sel.appendChild(opt)
      } else {
        sel.innerHTML = '<option value="">— click Detect —</option>'
      }
    } else if (model.type === 'api') {
      _showFields('api')
      document.getElementById('modelApiBaseUrl').value    = model.base_url   || ''
      document.getElementById('modelApiModelName').value  = model.model_name || ''
      document.getElementById('modelApiKey').value        = model.api_key    || ''
    } else if (model.type === 'anthropic') {
      _showFields('anthropic')
      document.getElementById('modelAnthropicBaseUrl').value   = model.base_url   || 'https://api.anthropic.com'
      document.getElementById('modelAnthropicModelName').value = model.model_name || ''
      document.getElementById('modelAnthropicApiKey').value    = model.api_key    || ''
    } else if (model.type === 'cli') {
      _showFields('cli')
      document.getElementById('modelCliExecutable').value = model.executable || ''
      document.getElementById('modelCliModelName').value  = model.model_name || ''
      document.getElementById('modelCliFlags').value      = model.flags      || ''
    }

    document.getElementById('modelModalOverlay').classList.remove('hidden')
  }

  function closeModelModal() {
    document.getElementById('modelModalOverlay').classList.add('hidden')
    editingId = null
  }

  function _resetModalForm() {
    // Default selection: API (first option)
    document.querySelectorAll('input[name="modelType"]').forEach(r => {
      r.checked  = r.value === 'api'
      r.disabled = false
    })
    document.getElementById('modelLabel').value         = ''
    document.getElementById('modelBaseUrl').value       = 'http://localhost:11434'
    document.getElementById('modelName').innerHTML      = '<option value="">— click Detect —</option>'
    document.getElementById('modelOllamaApiKey').value  = ''
    document.getElementById('modelApiBaseUrl').value    = ''
    document.getElementById('modelApiModelName').value  = ''
    document.getElementById('modelApiKey').value        = ''
    document.getElementById('modelAnthropicBaseUrl').value   = 'https://api.anthropic.com'
    document.getElementById('modelAnthropicModelName').value = ''
    document.getElementById('modelAnthropicApiKey').value    = ''
    document.getElementById('modelCliExecutable').value = ''
    document.getElementById('modelCliModelName').value  = ''
    document.getElementById('modelCliFlags').value      = ''
    // Reset password fields to hidden mode
    ;['modelApiKey', 'modelOllamaApiKey', 'modelAnthropicApiKey'].forEach(id => {
      const input = document.getElementById(id)
      if (input) input.type = 'password'
    })
    document.getElementById('modelIsDefault').checked = (models.length === 0)
    _showFields('api')
    _updateTypeHint('api')
  }

  /** Show the fields section for the selected type; hide the others. */
  function _showFields(type) {
    document.getElementById('ollamaFields').classList.toggle('hidden',    type !== 'ollama')
    document.getElementById('apiFields').classList.toggle('hidden',       type !== 'api')
    document.getElementById('anthropicFields').classList.toggle('hidden', type !== 'anthropic')
    document.getElementById('cliFields').classList.toggle('hidden',       type !== 'cli')
  }

  /** Update the contextual hint text below the type radio buttons. */
  function _updateTypeHint(type) {
    const hint = document.getElementById('modelTypeHint')
    if (!hint) return
    if (type === 'api') {
      hint.className = 'form-type-hint form-type-hint--api'
      hint.innerHTML = 'Compatible with any <strong>OpenAI-compatible API</strong> — Groq (free tier), OpenAI, Together AI, Mistral, and more. Set the Base URL to the provider\'s endpoint and paste your API key below.'
    } else if (type === 'ollama') {
      hint.className = 'form-type-hint form-type-hint--ollama'
      hint.innerHTML = 'Runs locally — no API key needed. Requires <strong>Ollama</strong> to be installed and running. To use Ollama Cloud instead, set the Base URL to your cloud endpoint and paste an API key.'
    } else if (type === 'anthropic') {
      hint.className = 'form-type-hint form-type-hint--anthropic'
      hint.innerHTML = 'Connects directly to <strong>Anthropic\'s Messages API</strong>. Paste your Anthropic API key below.'
    } else if (type === 'cli') {
      hint.className = 'form-type-hint form-type-hint--cli'
      hint.innerHTML = 'Spawns a locally installed CLI (<strong>Claude Code</strong> or <strong>Agy</strong>) as a subprocess. No API key is stored — the CLI must already be installed and logged in on this machine.'
    } else {
      hint.className = 'form-type-hint'
      hint.innerHTML = ''
    }
  }

  /* ══════════════════════════════════════════════════════════════════════
     CRUD operations
     ════════════════════════════════════════════════════════════════════ */

  async function saveModel() {
    const type  = document.querySelector('input[name="modelType"]:checked')?.value || 'api'
    const label = document.getElementById('modelLabel').value.trim()

    if (!label) {
      alert('Please enter a label for the model.')
      document.getElementById('modelLabel').focus()
      return
    }

    const data = {
      label,
      type,
      is_default: document.getElementById('modelIsDefault').checked,
    }

    if (type === 'ollama') {
      data.base_url    = document.getElementById('modelBaseUrl').value.trim() || 'http://localhost:11434'
      data.model_name  = document.getElementById('modelName').value           || null
      data.api_key     = document.getElementById('modelOllamaApiKey').value.trim() || null
    } else if (type === 'api') {
      const apiBase = document.getElementById('modelApiBaseUrl').value.trim()
      if (!apiBase) {
        alert('Please enter a Base URL for the API.')
        document.getElementById('modelApiBaseUrl').focus()
        return
      }
      data.base_url   = apiBase
      data.model_name = document.getElementById('modelApiModelName').value.trim() || null
      data.api_key    = document.getElementById('modelApiKey').value.trim()       || null
    } else if (type === 'anthropic') {
      data.base_url   = document.getElementById('modelAnthropicBaseUrl').value.trim() || 'https://api.anthropic.com'
      data.model_name = document.getElementById('modelAnthropicModelName').value.trim() || null
      data.api_key    = document.getElementById('modelAnthropicApiKey').value.trim() || null
      if (!data.api_key) {
        alert('Please enter an Anthropic API key.')
        document.getElementById('modelAnthropicApiKey').focus()
        return
      }
    } else if (type === 'cli') {
      const exe = document.getElementById('modelCliExecutable').value.trim()
      if (!exe) {
        alert('Please enter an executable name (e.g. claude or agy).')
        document.getElementById('modelCliExecutable').focus()
        return
      }
      data.executable = exe
      data.model_name = document.getElementById('modelCliModelName').value.trim() || null
      data.flags      = document.getElementById('modelCliFlags').value.trim()     || null
    }

    const btn = document.getElementById('btnSaveModel')
    if (btn) { btn.disabled = true; btn.textContent = 'Saving…' }

    try {
      if (editingId) {
        data.id = editingId
        await window.electronAPI.aiConfig.update(data)
      } else {
        await window.electronAPI.aiConfig.create(data)
      }
      await loadModels()
      _renderModelList()
      applyActiveModel()
      closeModelModal()
    } catch (e) {
      console.error('[AIConfig] Save failed:', e)
      alert('Failed to save model: ' + e.message)
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Save' }
    }
  }

  async function deleteModel(id) {
    const model = models.find(m => m.id === id)
    if (!model) return
    if (!confirm(`Delete "${model.label}"?`)) return

    try {
      await window.electronAPI.aiConfig.delete(id)
      // Clear activeModelId if this was the selected model
      if (localStorage.getItem('activeModelId') === id) {
        localStorage.removeItem('activeModelId')
      }
      await loadModels()
      _renderModelList()
      applyActiveModel()
    } catch (e) {
      console.error('[AIConfig] Delete failed:', e)
      alert('Failed to delete model: ' + e.message)
    }
  }

  async function setDefault(id) {
    try {
      await window.electronAPI.aiConfig.setDefault(id)
      await loadModels()
      _renderModelList()
      applyActiveModel()
    } catch (e) {
      console.error('[AIConfig] Set default failed:', e)
    }
  }

  /* ══════════════════════════════════════════════════════════════════════
     Ollama model detection
     ════════════════════════════════════════════════════════════════════ */

  async function detectOllamaModels() {
    const btn     = document.getElementById('btnDetectOllama')
    const baseUrl = document.getElementById('modelBaseUrl').value.trim() || 'http://localhost:11434'
    const sel     = document.getElementById('modelName')

    if (btn) { btn.disabled = true; btn.textContent = 'Detecting…' }

    try {
      const names = await window.electronAPI.ollama.listModels(baseUrl)
      sel.innerHTML = ''
      if (!names || !names.length) {
        sel.innerHTML = '<option value="">No models found</option>'
      } else {
        names.forEach(name => {
          const opt       = document.createElement('option')
          opt.value       = name
          opt.textContent = name
          sel.appendChild(opt)
        })
      }
    } catch (e) {
      console.error('[AIConfig] Ollama detect failed:', e)
      sel.innerHTML = '<option value="">Failed to connect</option>'
      alert('Could not reach Ollama at ' + baseUrl + '.\nIs Ollama running?')
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Detect' }
    }
  }

  /* ══════════════════════════════════════════════════════════════════════
     Model-picker dropdown (in the AI chat header)
     ════════════════════════════════════════════════════════════════════ */

  function toggleModelPicker() {
    const dropdown = document.getElementById('modelPickerDropdown')
    const trigger  = document.getElementById('btnModelPicker')
    if (!dropdown) return
    if (dropdown.classList.contains('hidden')) {
      _renderPickerList()
      // Position with fixed coords (relative to the viewport) so the dropdown
      // isn't clipped by the .ai-bottom-panel's `overflow: hidden`. The trigger
      // now lives in a header pinned near the bottom of the window, so flip
      // the dropdown upward when there isn't enough room below it.
      if (trigger) {
        const rect = trigger.getBoundingClientRect()
        const estHeight = 260
        const spaceBelow = window.innerHeight - rect.bottom
        if (spaceBelow < estHeight + 12) {
          dropdown.style.top    = 'auto'
          dropdown.style.bottom = `${window.innerHeight - rect.top + 6}px`
        } else {
          dropdown.style.bottom = 'auto'
          dropdown.style.top    = `${rect.bottom + 6}px`
        }
        dropdown.style.right = `${window.innerWidth - rect.right}px`
      }
      dropdown.classList.remove('hidden')
    } else {
      dropdown.classList.add('hidden')
    }
  }

  function closeModelPicker() {
    document.getElementById('modelPickerDropdown')?.classList.add('hidden')
  }

  function _renderPickerList() {
    const list = document.getElementById('modelPickerList')
    if (!list) return

    const active = getActiveModel()

    if (!models.length) {
      list.innerHTML = '<div class="picker-empty">No models configured.<br>Add one in Settings.</div>'
      return
    }

    list.innerHTML = models.map(m => {
      const missing = _validateModel(m)
      return `
      <div class="picker-item ${active && active.id === m.id ? 'picker-item--active' : ''}"
           data-picker-id="${esc(m.id)}">
        <span class="picker-item-label">${esc(m.label)}</span>
        ${missing.length ? `<span class="picker-item-warning" title="${esc('Missing: ' + missing.join(', '))}">⚠</span>` : ''}
        <span class="type-badge type-badge--${esc(m.type)}">${m.type.toUpperCase()}</span>
      </div>
    `
    }).join('')
  }

  function selectModel(id) {
    localStorage.setItem('activeModelId', id)
    applyActiveModel()
    closeModelPicker()
  }

  /* ══════════════════════════════════════════════════════════════════════
     Event wiring (called once from init)
     ════════════════════════════════════════════════════════════════════ */

  /* ══════════════════════════════════════════════════════════════════════
     Editor font settings — size + family
     ════════════════════════════════════════════════════════════════════ */

  const FONT_SIZE_MIN = 10
  const FONT_SIZE_MAX = 24

  /** Read persisted font preferences and apply them on startup. */
  function _initEditorFont() {
    const savedSize   = parseInt(localStorage.getItem('editorFontSize')   || '13', 10)
    const savedFamily = localStorage.getItem('editorFontFamily') || ''

    _applyFontSize(savedSize, false)   // false = don't re-save (already stored)

    if (savedFamily) {
      _applyFontFamily(savedFamily, false)
      const sel = document.getElementById('editorFontFamily')
      if (sel) sel.value = savedFamily
    }

    // Seed the startup-mode selector with the saved preference (default: preview)
    const savedStartupMode = localStorage.getItem('startupMode') || 'preview'
    const startupModeSel   = document.getElementById('startupMode')
    if (startupModeSel) startupModeSel.value = savedStartupMode

    // Seed the quick-edit selector with the saved preference (default: on)
    const quickEditSel = document.getElementById('quickEditPreview')
    if (quickEditSel) quickEditSel.value = localStorage.getItem('quickEditPreview') || 'on'

    // Seed the In Short banner selector (default: on)
    const inShortSel = document.getElementById('inShortBanner')
    if (inShortSel) inShortSel.value = localStorage.getItem('inShortBanner') || 'on'

    // Seed the preview-width selector (default: readable)
    _applyPreviewWidth(localStorage.getItem('previewWidth') || 'readable')

    // Seed the explorer-mode selector with the saved preference (default: root-only)
    const savedExplorerMode = localStorage.getItem('explorerMode') || 'multi-level'
    const explorerModeSel   = document.getElementById('explorerMode')
    if (explorerModeSel) explorerModeSel.value = savedExplorerMode

    // Seed the launch-behavior selector with the saved preference (default: untitled)
    const savedLaunchBehavior = localStorage.getItem('launchBehavior') || 'untitled'
    const launchBehaviorSel   = document.getElementById('launchBehavior')
    if (launchBehaviorSel) launchBehaviorSel.value = savedLaunchBehavior

    const openFilesInSel = document.getElementById('openFilesIn')
    if (openFilesInSel) openFilesInSel.value = localStorage.getItem('openFilesIn') || 'current-window'
  }

  /**
   * Change font size by `delta` steps (±1) and persist.
   * @param {number} delta  +1 to increase, -1 to decrease
   */
  function _changeFontSize(delta) {
    const current = parseInt(
      getComputedStyle(document.documentElement)
        .getPropertyValue('--editor-font-size') || '13',
      10
    )
    const next = Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, current + delta))
    _applyFontSize(next, true)
  }

  /**
   * Apply a font size (px number) to the editor and update the display badge.
   * @param {number}  size    Font size in px
   * @param {boolean} persist Whether to save to localStorage
   */
  function _applyFontSize(size, persist = true) {
    size = Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, size))
    document.documentElement.style.setProperty('--editor-font-size', `${size}px`)

    const badge = document.getElementById('fontSizeValue')
    if (badge) badge.textContent = size

    // Invalidate the canvas ruler so line numbers re-measure with the new size
    if (typeof window.invalidateEditorRuler === 'function') window.invalidateEditorRuler()

    if (persist) localStorage.setItem('editorFontSize', size)
  }

  /**
   * Apply a font-family string to the editor elements and preview strip.
   * @param {string}  family  CSS font-family value
   * @param {boolean} persist Whether to save to localStorage
   */
  function _applyFontFamily(family, persist = true) {
    const targets = [
      document.querySelector('.editor-wrapper'),
      document.getElementById('editor-highlight'),
      document.getElementById('mdEditor'),
      document.getElementById('line-numbers'),
      document.getElementById('editorFontPreview'),
    ]
    targets.forEach(el => { if (el) el.style.fontFamily = family })

    // Invalidate the canvas ruler — font metrics have changed
    if (typeof window.invalidateEditorRuler === 'function') window.invalidateEditorRuler()

    if (persist) localStorage.setItem('editorFontFamily', family)
  }

  /** Apply + persist the preview width, keeping the settings select and header button in sync. */
  function _applyPreviewWidth(value) {
    localStorage.setItem('previewWidth', value)
    document.documentElement.setAttribute('data-preview-width', value)
    const sel = document.getElementById('previewWidth')
    if (sel) sel.value = value
    const btn = document.getElementById('btn-toggle-preview-width')
    if (btn) {
      const full = value === 'full'
      btn.classList.toggle('icon-btn--active', full)
      btn.setAttribute('aria-pressed', String(full))
      // Icon shows the current state; the tooltip says what a click will do
      btn.querySelector('.pw-lines')?.setAttribute('d', full
        ? 'M6 9h12M6 12h12M6 15h12'               // text across the whole page
        : 'M8 8v8M16 8v8M10 10h4M10 13h4')       // narrow column between margins
      btn.title = full ? 'Use readable width' : 'Use full width'
    }
  }

  function _wireEvents() {

    /* Settings gear button */
    document.getElementById('btnSettings')?.addEventListener('click', openSettings)

    /* AI welcome screen — "Add a model" CTA button */
    document.getElementById('btnAiWelcomeAddModel')?.addEventListener('click', () => {
      openSettings()
      // Switch straight to the AI tab inside settings
      const aiTab = document.querySelector('[data-settings-panel="ai"]')
      if (aiTab) {
        aiTab.click()
      }
    })

    /* Close settings panel */
    document.getElementById('btnCloseSettings')?.addEventListener('click', closeSettings)
    // Backdrop click intentionally disabled — use the ✕ button to close

    /* Add model */
    document.getElementById('btnAddModel')?.addEventListener('click', openAdd)

    /* Close model modal */
    document.getElementById('btnCloseModelModal')?.addEventListener('click', closeModelModal)
    // Backdrop click intentionally disabled — use the ✕ button to close
    document.getElementById('btnCancelModel')?.addEventListener('click', closeModelModal)

    /* Save model */
    document.getElementById('btnSaveModel')?.addEventListener('click', saveModel)

    /* Type radio → switch visible fields + update contextual hint */
    document.querySelectorAll('input[name="modelType"]').forEach(r => {
      r.addEventListener('change', () => {
        _showFields(r.value)
        _updateTypeHint(r.value)
      })
    })

    /* Ollama detect */
    document.getElementById('btnDetectOllama')?.addEventListener('click', detectOllamaModels)

    /* API key show / hide toggle — wired identically for every password-type key field */
    function _wireApiKeyToggle(btnId, inputId, iconId) {
      document.getElementById(btnId)?.addEventListener('click', () => {
        const input = document.getElementById(inputId)
        const icon  = document.getElementById(iconId)
        if (!input) return
        const isHidden = input.type === 'password'
        input.type = isHidden ? 'text' : 'password'
        // Swap eye icon to eye-off when key is visible
        icon.innerHTML = isHidden
          ? `<path d="M17.94 17.94A10 10 0 0 1 12 20C5 20 1 12 1 12a18 18 0 0 1 5.06-5.94"
                 stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
             <path d="M9.9 4.24A9 9 0 0 1 12 4c7 0 11 8 11 8a18 18 0 0 1-2.16 3.19"
                 stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
             <line x1="1" y1="1" x2="23" y2="23"
                 stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`
          : `<path d="M1 12C1 12 5 4 12 4s11 8 11 8-4 8-11 8S1 12 1 12Z"
                 stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
             <circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="2"/>`
      })
    }
    _wireApiKeyToggle('btnToggleApiKey',         'modelApiKey',         'apiKeyEyeIcon')
    _wireApiKeyToggle('btnToggleOllamaApiKey',   'modelOllamaApiKey',   'ollamaApiKeyEyeIcon')
    _wireApiKeyToggle('btnToggleAnthropicApiKey','modelAnthropicApiKey','anthropicApiKeyEyeIcon')

    /* Model card actions — delegated listener on the list container */
    document.getElementById('modelConfigList')?.addEventListener('click', e => {
      const btn = e.target.closest('[data-action]')
      if (!btn) return
      const { action, id } = btn.dataset
      if (action === 'edit')        openEdit(id)
      else if (action === 'delete') deleteModel(id)
      else if (action === 'set-default') setDefault(id)
    })

    /* Model picker trigger */
    document.getElementById('btnModelPicker')?.addEventListener('click', e => {
      e.stopPropagation()
      toggleModelPicker()
    })

    /* Model picker list — delegated listener */
    document.getElementById('modelPickerList')?.addEventListener('click', e => {
      const item = e.target.closest('[data-picker-id]')
      if (item) selectModel(item.dataset.pickerId)
    })

    /* Manage models → open settings */
    document.getElementById('btnManageModels')?.addEventListener('click', () => {
      closeModelPicker()
      openSettings()
    })

    /* Close picker when clicking outside */
    document.addEventListener('click', e => {
      const dropdown = document.getElementById('modelPickerDropdown')
      const trigger  = document.getElementById('btnModelPicker')
      if (!dropdown || dropdown.classList.contains('hidden')) return
      if (!dropdown.contains(e.target) && e.target !== trigger && !trigger?.contains(e.target)) {
        closeModelPicker()
      }
    })

    /* Escape closes any open overlay */
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return
      closeModelPicker()
      // Only close the innermost open modal
      const modelModal = document.getElementById('modelModalOverlay')
      if (!modelModal?.classList.contains('hidden')) { closeModelModal(); return }
      closeSettings()
    })

    /* ── Settings nav — tab switching ─────────────────────────────── */
    document.querySelectorAll('.settings-nav-item').forEach(btn => {
      btn.addEventListener('click', () => {
        // Activate nav item
        document.querySelectorAll('.settings-nav-item').forEach(b => b.classList.remove('active'))
        btn.classList.add('active')
        // Show matching pane, hide others
        const target = btn.dataset.settingsPanel
        document.querySelectorAll('.settings-pane').forEach(pane => {
          pane.classList.toggle('hidden', pane.id !== `settingsPane-${target}`)
        })
      })
    })

    /* ── Editor font size stepper ─────────────────────────────────── */
    document.getElementById('btnFontSizeDown')?.addEventListener('click', () => {
      _changeFontSize(-1)
    })
    document.getElementById('btnFontSizeUp')?.addEventListener('click', () => {
      _changeFontSize(+1)
    })

    /* ── Editor font family selector ──────────────────────────────── */
    document.getElementById('editorFontFamily')?.addEventListener('change', e => {
      _applyFontFamily(e.target.value)
    })

    /* ── Startup mode selector ────────────────────────────────────── */
    document.getElementById('startupMode')?.addEventListener('change', e => {
      localStorage.setItem('startupMode', e.target.value)
    })

    /* ── Quick edit in Preview ─────────────────────────────────────── */
    document.getElementById('quickEditPreview')?.addEventListener('change', e => {
      localStorage.setItem('quickEditPreview', e.target.value)
      if (typeof QuickEdit !== 'undefined') QuickEdit.applySetting()
    })

    /* ── Preview width selector ──────────────────────────────────── */
    document.getElementById('previewWidth')?.addEventListener('change', e => {
      _applyPreviewWidth(e.target.value)
    })

    document.getElementById('inShortBanner')?.addEventListener('change', e => {
      localStorage.setItem('inShortBanner', e.target.value)
      if (typeof InShort !== 'undefined') InShort.applySetting()
    })

    /* Header button flips between readable and full width */
    document.getElementById('btn-toggle-preview-width')?.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-preview-width')
      _applyPreviewWidth(current === 'full' ? 'readable' : 'full')
    })

    /* ── Explorer mode selector ────────────────────────────────────── */
    document.getElementById('explorerMode')?.addEventListener('change', e => {
      localStorage.setItem('explorerMode', e.target.value)
      FileTreeManager.updateFolderToolbarButtons()
      FileTreeManager.refresh()
      RecentsPanel.applyExplorerMode()
      RecentsPanel.render()
    })

    document.getElementById('openFilesIn')?.addEventListener('change', e => {
      localStorage.setItem('openFilesIn', e.target.value)
    })

    /* ── Launch behavior selector ─────────────────────────────────── */
    document.getElementById('launchBehavior')?.addEventListener('change', e => {
      localStorage.setItem('launchBehavior', e.target.value)
    })
  }

  /* ── Public API ──────────────────────────────────────────────────────── */
  return {
    init,
    openSettings,
    closeSettings,
    openEdit,
    deleteModel,
    setDefault,
    selectModel,
    getActiveModel,
    validateModel: _validateModel,
  }

})()

/* Kick off on DOMContentLoaded (runs after index.js's own listener). */
document.addEventListener('DOMContentLoaded', () => {
  AIConfigManager.init()
})
