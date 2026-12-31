/**
 * @jest-environment jsdom
 */
const { MarkdownRenderer } = require('../src/renderer/markdownRenderer.js');

const NOTES = [
  { id: 'a', text: '# First\nbody a', updated: 2, pinned: false },
  { id: 'b', text: '# Second\nbody b', updated: 1, pinned: false },
];

/** Load a fresh copy of the module, as an app launch would, and open the Scratchpad. */
async function launch() {
  jest.resetModules();
  document.body.innerHTML = '<div class="main-content"></div>';
  const { ScratchNotes } = require('../src/renderer/scratchNotes.js');
  await ScratchNotes.open();
}

const openIds = () => [...document.querySelectorAll('.scratch-card:not(.is-collapsed)')].map(c => c.dataset.id);
const toggle = id => document.querySelector(`.scratch-card[data-id="${id}"] .scratch-card__toggle`).click();
const toggleAll = () => document.querySelector('.scratch-toggle-all');

beforeEach(() => {
  localStorage.clear();
  global.MarkdownRenderer = MarkdownRenderer;
  global.SaveManager = { getDraft: () => '', hasDraft: () => false };
  window.electronAPI = { notes: { read: async () => ({ exists: true, notes: NOTES.map(n => ({ ...n })) }), write: jest.fn() } };
});

describe('Scratchpad accordion', () => {
  test('notes start collapsed', async () => {
    await launch();
    expect(document.querySelectorAll('.scratch-card')).toHaveLength(2);
    expect(openIds()).toEqual([]);
    expect(toggleAll().textContent).toBe('Expand all');
  });

  test('an opened note stays open after a restart, until it is closed', async () => {
    await launch();
    toggle('b');
    expect(openIds()).toEqual(['b']);
    await launch();
    expect(openIds()).toEqual(['b']);
    toggle('b');
    await launch();
    expect(openIds()).toEqual([]);
  });

  test('Collapse all closes every note and is remembered', async () => {
    await launch();
    toggle('a');
    expect(toggleAll().textContent).toBe('Collapse all');
    toggleAll().click();
    expect(openIds()).toEqual([]);
    toggleAll().click();
    expect(openIds()).toEqual(['a', 'b']);
    toggleAll().click();
    await launch();
    expect(openIds()).toEqual([]);
  });

  test('pinned notes move to their own group on top, and back when unpinned', async () => {
    const groups = () => [...document.querySelectorAll('.scratch-group')].map(g =>
      [g.getAttribute('aria-label'), ...[...g.querySelectorAll('.scratch-card')].map(c => c.dataset.id)]);
    const pin = id => document.querySelector(`.scratch-card[data-id="${id}"] [data-act="pin"]`).click();
    await launch();
    expect(groups()).toEqual([]);
    pin('b');
    expect(groups()).toEqual([['Pinned', 'b'], ['Notes', 'a']]);
    pin('a');
    expect(groups()).toEqual([['Pinned', 'a', 'b']]);
    pin('a'); pin('b');
    expect(groups()).toEqual([]);
    expect(document.querySelectorAll('.scratch-card')).toHaveLength(2);
  });

  test('going back from the editor saves the note and does not mark it as being edited', async () => {
    global.currentFile = { path: null };
    global.mdEditor = document.createElement('textarea');
    global.SaveManager.setDraft = jest.fn();
    window.restoreDraftFile = async text => { mdEditor.value = text; };
    Element.prototype.scrollIntoView = jest.fn();
    try {
      jest.resetModules();
      document.body.innerHTML = '<div class="main-content"><div id="editorArea"></div></div>';
      const { ScratchNotes } = require('../src/renderer/scratchNotes.js');
      await ScratchNotes.open();
      document.querySelector('.scratch-card[data-id="a"] [data-act="edit"]').click();
      await new Promise(r => setTimeout(r));
      mdEditor.value = '# First\nchanged';
      document.querySelector('.scratch-bar__back').click();
      await new Promise(r => setTimeout(r, 450));
      const saved = window.electronAPI.notes.write.mock.calls.at(-1)[0];
      expect(saved.find(n => n.id === 'a').text).toBe('# First\nchanged');
      const card = document.querySelector('.scratch-card[data-id="a"]');
      expect(card.textContent).toContain('changed');
      expect(card.textContent).not.toContain('Editing');
    } finally {
      delete global.currentFile; delete global.mdEditor; delete window.restoreDraftFile;
    }
  });
});
