'use strict';

const { OrganizeFolder } = require('../src/renderer/organizeFolder.js');
const { parse, brief, links, cleanRel, compare, parseDesign, pickRenames, locator } = OrganizeFolder._test;

const files = [
  { name: 'budget.md', dir: '' },
  { name: 'tax.md', dir: 'Finance' },
  { name: 'pasta.md', dir: 'Work' },
];
const ctx = { folders: ['', 'Finance', 'Work'] };
const reply = moves => '```json\n' + JSON.stringify({ moves }) + '\n```';

describe('OrganizeFolder', () => {
  test('matches existing folders regardless of case', () => {
    const [m] = parse(reply([{ id: 1, folder: 'finance', reason: 'Money' }]), files, false, ctx);
    expect(m).toMatchObject({ file: files[0], to: 'Finance', reason: 'Money', on: true });
  });

  test('"Keep my folders" drops folders that do not exist', () => {
    const moves = [{ id: 3, folder: 'Recipes' }];
    expect(parse(reply(moves), files, false, ctx)).toHaveLength(0);
    expect(parse(reply(moves), files, true, ctx)[0].to).toBe('Recipes');
  });

  test('ignores unknown ids, duplicates and files already in place', () => {
    const moves = [{ id: 9, folder: 'Work' }, { id: 2, folder: 'Finance' }, { id: 1, folder: 'Work' }, { id: 1, folder: 'Finance' }];
    expect(parse(reply(moves), files, true, ctx).map(m => m.to)).toEqual(['Work']);
  });

  test('folder paths cannot leave the opened folder', () => {
    expect(cleanRel('../../etc')).toBe('etc');
    expect(cleanRel('/a/ b /../c\\d')).toBe('a/b/c/d');
  });

  test('an unreadable reply is an error, not an empty plan', () => {
    expect(() => parse('sorry', files, true, ctx)).toThrow(/It said: “sorry”/);
    expect(() => parse('', files, true, ctx)).toThrow(/empty reply/);
  });

  test.each([
    ['text with braces around it', 'Looking at {these}:\n{"moves": [{"id": 1, "folder": "Work"}]}\nUse {id} as given.'],
    ['a revised answer', '{"moves": [{"id": 1, "folder": "Finance"}]} Wait, better: {"moves": [{"id": 1, "folder": "Work"}]}'],
    ['a trailing comma', '{"moves": [{"id": 1, "folder": "Work"},]}'],
    ['a bare array', '[{"id": 1, "folder": "Work"}]'],
    ['unescaped quotes in a reason', '{"moves": [{"id": 1, "folder": "Work", "reason": "a "work" file"}]}'],
    ['a cut-off reply', '```json\n{"moves": [{"id": 1, "folder": "Work", "reason": "x"}, {"id": 2, "fol'],
    ['thinking first', '<think>{"moves": []}</think>{"moves": [{"id": "1", "folder": "Work"}]}'],
  ])('reads a reply with %s', (_name, text) => {
    expect(parse(text, files, false, ctx).map(m => [m.file.name, m.to])).toEqual([['budget.md', 'Work']]);
  });

  test('an empty list of moves is a valid answer', () => {
    expect(parse('All good! {"moves": []}', files, true, ctx)).toEqual([]);
  });

  test('brief has headings and a short start, without frontmatter', () => {
    const b = brief('---\ntags: [x]\n---\n# Title\n\n' + 'word '.repeat(500));
    expect(b.startsWith('Headings: Title\nword')).toBe(true);
    expect(b).not.toContain('tags');
    expect(b.length).toBeLessThan(400);
  });

  test('compares folders now and after the ticked moves', () => {
    const c = { folders: ['', 'Finance', 'Work'], files, fixed: [{ name: '_tasks.md', dir: '' }] };
    const moves = [
      { file: files[0], to: 'Finance', on: false },
      { file: files[2], to: 'Food/Pasta', on: true },
    ];
    const rows = compare(c, moves).map(({ dir, isNew, leaving, arriving, unticked, same }) => [dir, isNew, leaving, arriving, unticked, same]);
    expect(rows).toEqual([
      ['', false, [], [], [0], ['_tasks.md']],
      ['Finance', false, [], [], [], ['tax.md']],
      ['Food', true, [], [], [], []],
      ['Food/Pasta', true, [], [1], [], []],
      ['Work', false, [1], [], [], []],
    ]);
  });

  test('restructure: a rename carries sub-folders, unsafe ones are dropped', () => {
    const c = { folders: ['', 'Build', 'Build/Old', 'Sales', 'Docs'] };
    const design = parseDesign(JSON.stringify({ folders: [
      { path: 'Engineering', was: 'build', about: 'Code' },
      { path: 'docs' },                             // kept, in its own spelling
      { path: 'Docs/Sales', was: 'Sales' },
      { path: 'Sales/Archive', was: 'Sales' },      // into itself, and already renamed
      { path: '../../x' },
    ] }), c);
    expect(design.map(d => d.path)).toEqual(['Engineering', 'Docs', 'Docs/Sales', 'Sales/Archive', 'x']);
    const renames = pickRenames(design, c);
    expect(renames).toEqual([{ from: 'Build', to: 'Engineering' }, { from: 'Sales', to: 'Docs/Sales' }]);
    expect(c.folders.map(locator(renames))).toEqual(['', 'Engineering', 'Engineering/Old', 'Docs/Sales', 'Docs']);
  });

  test('restructure: only folders with nothing left in them are removed', () => {
    const f = [{ name: 'a.md', dir: 'A' }, { name: 'b.md', dir: 'B' }, { name: 'a.md', dir: 'C' }];
    const c = { folders: ['', 'A', 'B', 'C', 'D'], files: f, fixed: [], other: { B: 2 } };
    const moves = f.map(file => ({ file, to: 'D', on: true }));
    const rows = compare(c, moves, [{ from: 'D', to: 'Notes' }].map(r => ({ ...r, to: 'D2' })), true);
    const by = d => rows.find(r => r.dir === d);
    expect(by('A').removed).toBe(true);
    expect(by('B').removed).toBe(false);            // still holds 2 images
    expect(by('C').removed).toBe(false);           // its a.md clashes, so it stays
    expect(by('D2').removed).toBe(true);            // D was renamed, and nothing moves to D2
    expect(by('D')).toMatchObject({ isNew: true, arriving: [0, 1, 2], clash: [2] });
  });

  test('finds relative links only', () => {
    expect(links('[a](../x.md) ![i](img/p%201.png) [w](https://a.b) [h](#top)', 'Work')).toEqual(['x.md', 'work/img/p 1.png']);
  });
});
