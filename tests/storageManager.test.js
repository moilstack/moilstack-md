/** @jest-environment jsdom */
const { StorageManager } = require('../src/renderer/storageManager.js');

describe('recent files and folders', () => {
  beforeEach(() => localStorage.clear());

  const files = () => StorageManager.getRecentItems().filter(i => i.type === 'file');

  test('opening many files never drops a folder', () => {
    for (let i = 0; i < 12; i++) StorageManager.addRecentItem('folder', `/work/p${i}`, `p${i}`);
    for (let i = 0; i < 30; i++) StorageManager.addRecentItem('file', `/work/f${i}.md`, `f${i}.md`);
    expect(StorageManager.getRecentFolders()).toHaveLength(12);
    expect(files()).toHaveLength(10);
    expect(files()[0].path).toBe('/work/f29.md');
  });

  test('past the folder limit, the least recently opened folder goes', () => {
    const now = jest.spyOn(Date, 'now');
    let t = 1;
    now.mockImplementation(() => t++);
    for (let i = 0; i < 100; i++) StorageManager.addRecentItem('folder', `/p${i}`, `p${i}`);
    StorageManager.addRecentItem('folder', '/p0', 'p0');      // reopened, so /p1 is now the oldest
    StorageManager.addRecentItem('folder', '/new', 'new');
    now.mockRestore();
    const paths = StorageManager.getRecentFolders().map(f => f.path);
    expect(paths).toHaveLength(100);
    expect(paths).toContain('/p0');
    expect(paths).not.toContain('/p1');
  });
});
