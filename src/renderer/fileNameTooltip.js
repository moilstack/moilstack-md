/**
 * fileNameTooltip.js — full file/folder name on hover in the sidebar.
 *
 * Explorer and Recent Files rows cut long names short. Hovering a row shows
 * the whole name, with its folder underneath, in a themed bubble below it.
 * Buttons and the tag badge inside a row keep their own `title` tooltips.
 */
(() => {
  const tip = document.createElement('div')
  tip.className = 'toolbar-tooltip file-name-tooltip'
  tip.setAttribute('role', 'tooltip')
  const nameEl = document.createElement('div')
  const dirEl  = document.createElement('div')
  dirEl.className = 'file-name-tooltip__dir'
  tip.append(nameEl, dirEl)
  document.body.appendChild(tip)

  let current = null   // row under the pointer (kept after a click so the tip stays away)

  const hideTip = () => tip.classList.remove('toolbar-tooltip--visible')

  function show(row) {
    const path = row.dataset.path || row.dataset.folderPath
    const cut  = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'))
    nameEl.textContent = path.slice(cut + 1)
    dirEl.textContent  = path.slice(0, cut)

    const r = row.getBoundingClientRect()
    tip.style.left = `${Math.max(8, Math.min(r.left + 12, window.innerWidth - tip.offsetWidth - 8))}px`
    const below = r.bottom + 4
    tip.style.top = `${below + tip.offsetHeight > window.innerHeight - 8 ? r.top - tip.offsetHeight - 4 : below}px`
    tip.classList.add('toolbar-tooltip--visible')
  }

  function onOver(e) {
    const row = e.target.closest('.file-item[data-path], .folder-row[data-folder-path]')
    // No tip over a child with its own tooltip, or while the row is being renamed
    if (!row || e.target.closest('[title]') || row.querySelector('input')) {
      current = null
      hideTip()
    } else if (row !== current) {
      current = row
      show(row)
    }
  }

  for (const id of ['file-list', 'recents-list']) {
    const list = document.getElementById(id)
    if (!list) continue
    list.addEventListener('mouseover', onOver)
    list.addEventListener('mouseleave', () => { current = null; hideTip() })
    list.addEventListener('mousedown', hideTip)
  }
  document.addEventListener('scroll', hideTip, true)
  document.addEventListener('keydown', hideTip, true)
})()
