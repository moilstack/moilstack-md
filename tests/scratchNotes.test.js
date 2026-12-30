const { MarkdownRenderer } = require('../src/renderer/markdownRenderer.js');
global.MarkdownRenderer = MarkdownRenderer;
const { ScratchNotes } = require('../src/renderer/scratchNotes.js');

describe('ScratchNotes.toggleTask', () => {
  const { toggleTask } = ScratchNotes;

  test('ticks and unticks the chosen checkbox only', () => {
    expect(toggleTask('- [ ] a\n- [ ] b\n- [x] c', 1, true)).toBe('- [ ] a\n- [x] b\n- [x] c');
    expect(toggleTask('- [ ] a\n- [ ] b\n- [x] c', 2, false)).toBe('- [ ] a\n- [ ] b\n- [ ] c');
  });

  test('skips [ ] inside code blocks', () => {
    const text = '```\n- [ ] sample\n```\n\n- [ ] real';
    expect(toggleTask(text, 0, true)).toBe('```\n- [ ] sample\n```\n\n- [x] real');
  });

  test('handles nested items', () => {
    expect(toggleTask('- [ ] a\n  - [ ] b\n- [ ] c', 2, true)).toBe('- [ ] a\n  - [ ] b\n- [x] c');
  });

  test('returns null when there is no such checkbox', () => {
    expect(toggleTask('no tasks', 0, true)).toBeNull();
  });
});
