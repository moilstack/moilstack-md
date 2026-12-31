# Changelog

All notable new features and critical fixes for MoilStack .md.

---

## [Unreleased]

### Added
- **Choose where files from Finder / Explorer open** — *Settings → Open files from Finder / Explorer*: *In the current window* (default) or *In a new window*.

### Changed
- **Files from Finder / Explorer open in the current window** — instead of a new window. The sidebar keeps the folder you have open, and the file is listed at the top of Recent Files, right below Scratchpad.
- **Scratchpad accordion** — notes are now full-width sections, collapsed by default. Click a note's header to expand it; it stays open, even after a restart, until you collapse it or use *Collapse all*. *Expand all* opens every note. Pinned notes have their own **Pinned** group at the top. The header stays in view while a long note scrolls, and hovering shows every action: **In short**, **Copy**, **Copy as Markdown**, **Save as file…**, **Pin**, **Open full page**, **Edit** and **Delete**. Double-click a note to edit it. The *In short* summary now appears above the note's text instead of replacing it.
- **Scratchpad note bar uses icons** — while editing a note, the bar above the editor shows icons for **Copy text**, **Copy as Markdown** and **Save as file…**, and a **×** to close the note instead of *Done*.
- **Folder menu shows all your recent folders** — up to 100, in a scrolling list with a search box (by name or path) once there are 8 or more. ↑ / ↓ move through the list and Enter opens the first match. Folders with the same name also show where they are.

### Fixed
- **No more "Editing" label in the Scratchpad list** — going back to the list saves the note, so it no longer looks as if it's still being edited.
- **Scratchpad checkboxes are saved** — ticking a checkbox in the note list or the full page view now updates the note; before, it only stuck when changed in the editor.
- **Recent folders no longer disappear** — files and folders shared one 10-item list, so opening files pushed folders out of the folder menu.

---

## [1.1.9] - 2026-12-19

### Added
- **Scratchpad note cards** — click *Scratchpad* in Recent Files to see your quick notes as flat, equal-size cards, each with a title (its first line) and its rendered text. Click a card (or press Enter) to open the full note as a plain page in the content area, with a *← Scratchpad* back link and an icon toolbar for **In short**, **Copy**, **Copy as Markdown**, **Save as file…**, **Pin** and **Delete** (with Undo), plus **Edit**; ← / → step through notes and Esc goes back to the cards. *Edit* (or double-click) opens the note in the normal editor with every feature; typing there keeps the card up to date. While a note is open, a bar above the editor shows **← Scratchpad / note title** with **Copy**, **Save as file…** and **Done** (or press Esc), which returns to the grid with the note's card highlighted. **+ New note** and **Paste as note** in the header toolbar add notes in one click. Notes are kept automatically in the app's own data, never in your folders; the existing Scratchpad text becomes the first card.
- **Organize with AI** — the new folder button in the Explorer header, or *Organize with AI…* in a folder's right-click menu, suggests better folders for your files. Choose *Restructure my folders* (the AI designs a better structure and can rename, merge and remove folders), *Keep my folders* or *Suggest new folders too*. Compare your folders *Now* and *After* side by side: untick or change any move, rename folders with the pencil, and *After* updates. Nothing changes until you apply it, and *Undo* puts everything back. Only folders that are empty on disk are ever removed. Only a short extract of each file is sent to your AI model; files that seem to contain keys or passwords are sent by name only.
- **In short for Scratchpad notes** — hover a card and click ✨ to get a one- or two-sentence AI summary. Cards with a summary show it instead of the text (✨ switches back), and the open note shows it as an *In short* banner. Summaries are saved with the note and only regenerated on request; editing the note hides an out-of-date summary. Each card also has a hover **Delete** icon.
- **API key check before In short** — before a note or file is sent for a summary, it's checked on your device for things that look like API keys, tokens or private keys (OpenAI, Anthropic, AWS, GitHub, Google, Slack, Stripe, JWTs, `api_key = …` and similar). If any are found, you're asked first (*Summarize anyway*); clean text is summarized straight away.
- **Translucent sidebar** — on macOS the Explorer sidebar and the title bar above it use the native frosted-glass material, like Finder, Notes and Mail; on Windows 11 (22H2+) they use Mica. Sidebar rows use rounded, see-through highlights to match. Dark themes switch to the dark glass with a lighter tint. Reduce Transparency, high contrast, Windows 10 and older systems keep the solid sidebar.

### Changed
- **Midnight theme** — now a deep navy-charcoal (content `#101318`) instead of near-pure black, so it has depth and sits well next to the frosted sidebar. The teal accent is unchanged.
- **Unified toolbar header** — the document tools (Save, Export, Focus, Full width), Search, AI and the Edit / Preview / Split switch now sit in one header row, with Ideas, Tasks, Explorer, Theme and Settings grouped together on the right. Search is a round icon button (⌘⇧F / Ctrl+Shift+F still opens it). Document tools are hidden on the welcome screen and Scratchpad. The header uses the content background with no divider lines, so the title bar, toolbar and document read as one surface.
- **Refreshed dialogs and menus** — Settings, model, label, confirm, Table Builder and Version History dialogs use a frosted panel with rounder corners, more padding and a round close button; buttons are pill-shaped. Right-click, file, folder, AI, File (☰), theme, model and folder menus are frosted with rounded rows.
- **Search dialog** — roomier, Spotlight-style look.
- **AI chat** — the floating button is a frosted circle with a sparkle (turns to × when open). The popup is frosted, your messages show in accent-tinted bubbles, and the composer is one rounded card with an Ask / Edit switch and a round send button.
- **Recent Files** — the open button uses an open-folder icon.
- **Sidebar** — no divider lines around the Pinned section.
- **App appearance follows the theme** — until you choose a theme, the app follows the system Light / Dark setting. Once chosen, native menus, dialogs and the sidebar material use light or dark to match the theme.

### Fixed
- **Moved files keep their pin, label and version history** — also when you drag a file to another folder, use Suggest Folder or rename a folder.
- **Scratchpad *Edit* opens the editor** — it no longer stays in Preview when the editor was in preview-only mode.
- **Saving the Scratchpad from Recent Files** — choosing *Save* on the Scratchpad's × no longer fails after the file is written.

---

## [1.1.8] - 2026-11-13

### Added
- **What's new** — after an update, a *What's new* link appears next to the version in the status bar for that first run. Click it (or the version number, any time) to see the release notes.
- **AI Assistant works on Tasks and Ideas** — with the Tasks or Ideas view open, the AI Assistant reads and edits that list (e.g. "add a task to review the PR by Friday", "mark the API spec done") instead of the file hidden underneath. The chat's Context label shows the list, and Undo / Re-apply restore it. One-click AI actions stay off while a list is open.
- **Resizable AI Assistant** — drag the panel's left edge to make it wider or narrower; double-click to reset, or use ←/→ when the edge has focus. The width is remembered.
- **Identify Tasks (AI)** — right-click a file → *Identify Tasks (AI)…* to find up to 5 main pending tasks in it, with related steps combined into one. Pick the ones you want, edit their text, and hover a picked task to set its priority, date and tags. *Add to Tasks* adds them to the folder's Tasks with a "From: <file>" note. Nothing is added until you click.
- **Quick Edit modes** — Settings → Editor → Quick Edit in Preview is now *All blocks*, *Tables only* (Preview stays read-only except tables) or *Off (read-only)*.
- **Sidebar gradient** — the Explorer has a subtle gradient tinted with the theme's accent colour, in every theme.

### Changed
- **AI Assistant replies are formatted** — headings, lists, bold, code blocks, tables and links show as they would in Preview instead of raw Markdown. Code blocks have a copy button, web links open in the browser, and Copy still copies the Markdown.
- **In Short is easier to skim** — one or two sentences (20–35 words) with the 2–3 key phrases in bold. Older cached summaries are regenerated once in the new format.
- **Tomorrow group in Tasks** — tasks due tomorrow get their own group. Groups are now Overdue · Today · Tomorrow · This week · Next week · Later · No date. Weeks run Monday–Sunday, so "This week" ends on Sunday.
- **"This week" date button** — in the task details panel and the row date menu, next to Today / Tomorrow / Next week. It sets the date to this Sunday, the end of the week.
- **Tasks/Ideas search box** — the placeholder is just "Search".
- **One Light theme** — a new very light, cool blue-grey palette, so it no longer looks like a slightly darker copy of Light.
- **Tasks and Ideas rows** — tags, priority, date, notes and subtasks show on a line below the item's text instead of on the right.
- **Tasks and Ideas header** — the *Edit raw* link and × button are removed; Esc or the header button still closes the view. (*Edit raw* still appears when the file has lines the view can't show.)
- **Tasks and Ideas follow Preview Width** — with Preview Width set to Full, the lists fill the pane too.
- **Quieter Tasks / Ideas count badges** — a soft grey chip instead of the bright accent colour; overdue shows a soft red tint.

### Removed
- **Rename a whole folder from content** — the Explorer header button, the folder right-click item and the review dialog are gone. Right-click a single file → *Rename from Content* (or *Rename with AI*) still suggests a name.
- **Shortcut hint bar under Tasks and Ideas** — removed to save space. The keys still work when the list (not a text box) has focus.

### Fixed
- **Preview scrolling on macOS** — scrolling the Preview back up no longer stalls until you click it (the editor/preview scroll sync was pulling it back).
- **Tables right after a line of text** — a table with no blank line above it now renders as a table instead of raw `|` text.
- **Notes under a task** — an indented note line under a list item stays with it, and sub-tasks after the note nest under the parent in Preview.
- **Task details text box** — the task text no longer shows as half a line or disappears when the panel scrolls (e.g. many subtasks); text boxes re-fit when the panel width changes.
- **Edits lost when closing from Preview** — a block still open in Quick Edit or the Table Builder is saved before the window closes.
- **Unsaved-changes dialog closing itself** — the dialog now waits for Save / Discard changes / Cancel instead of flashing and closing the window.
- **Discard changes saved anyway** — closing no longer starts a background save while the dialog is shown, so Discard really discards.
- **Code blocks under list items** — a ``` fence indented under a numbered or bulleted item now renders as a code block instead of stray backticks and inline code.
- **Window size for files opened from Finder / Explorer** — a file opened while the app is running gets a new window the same size as the current one (cascaded, kept on screen) instead of the default 1280×800.

---

## [1.1.7] - 2026-10-20

### Added
- **Theme picker** — the theme button opens a menu of all themes with colour swatches and a ✓ on the current one, instead of cycling one theme per click. Light and dark themes are grouped.
- **Seven new themes** — Xcode Light, GitHub Light, One Light and Paper (light); Nord, Forest and Midnight (dark).
- **Theme-matched file icons** — Markdown, text-file and folder icons (and folder names) use colours from the current theme's palette.
- **Rename from Content** — right-click a file to suggest a name from its frontmatter `title:`, first heading or first line. Only the first 4 KB of the file is read. The usual rename box opens pre-filled.
- **Rename with AI** — the active AI model suggests a short name from the start of the file.
- **Rename a whole folder from content** — the Explorer header button (or a sub-folder's right-click menu) opens a review list of current → suggested names with editable names and tags. Nothing changes until you click Rename; *Suggest with AI* fills in AI names.
- **Tag suggestions while renaming** — existing tags plus `#hashtags` near the top, or AI tags that reuse tags already used in the folder (up to 3 per file). Saved straight to the file's frontmatter when the rename is confirmed.
- **Tags… in the file right-click menu** — edit any file's tags as pills: × to remove, type to add, with suggestions from tags already used in the folder.
- **Tag badge in the Explorer** — files with tags show a tag icon and count (hover to see them), in both Multi-level and Root folder only modes.
- **Search dialog** — clicking the header search box (or `Ctrl+Shift+F`) opens a dialog with the search box and every tag in the folder as clickable chips. Pick several tags and match *Any* or *All*; combine with text search.
- **Preview width** — Settings → Editor → Preview Width (current width or full width), plus a toolbar button next to Focus mode. Its page icon shows the current width.
- **Resizable Explorer** — drag the divider between the Explorer and the editor. Double-click resets it; ←/→ resize from the keyboard. The width is remembered.
- **Open File icon** beside the Recent Files header in the Explorer.
- **Toolbar tooltips** — the editor toolbar buttons show a styled tooltip quickly on hover.
- **"In short" banner in Preview** — a one- or two-sentence AI summary of the open file at the top of Preview, with a loading shimmer while it's written. On by default (Settings → Editor → In Short Banner) and hidden when no AI model is set up. Summaries are remembered per file until it changes; ↻ refreshes, × hides it for that file. Switching files quickly never shows a summary on the wrong file.
- **✨ AI → Explain** — a plain-language overview of the whole document (in short, key points, what to do) in the AI Assistant. The document isn't changed.
- **Suggest Folder (AI)…** in the file right-click menu — the AI looks at your folders and the start of the file, then offers the best existing folder and a new folder name, each with a reason, with its pick marked *Recommended*. Choose or edit either, then *Move*, *Create & Move* or *Cancel*.
- **Clear button in search** — a small × clears the search text; selected tags stay.
- **Folder Tasks** — a checklist button in the header shows the open-task count for the open folder (red when a task is overdue). Click it for a full-width Tasks view: quick add with priority (High/Med/Low) and an optional target date, created date added automatically. Tick to complete, click a task's text to edit it, click its priority to change it, × to delete (with confirmation). Overdue tasks come first; completed ones sit in a collapsed *Completed* section. Saved as `_tasks.md` in the folder.
- **Folder Ideas** — a lightbulb button with the idea count opens an Ideas view for jotting down ideas (text and created date). **→ Task** moves an idea to Tasks. Saved as `_ideas.md` in the folder.
- **Tasks/Ideas files stay editable** — `_tasks.md` and `_ideas.md` show in the Explorer; opening one shows its view, and *Edit raw* opens the Markdown. Hand edits are respected: lines the view doesn't recognise stay where they are, indented lines under an item stay with it (shown under it), and the view notes how many lines it isn't showing.
- **Rename Folder…** in the folder right-click menu — renames the folder in place in the Explorer. An open file inside it keeps working.
- **Better Tasks** — quick-add syntax (`Call bank !high tomorrow #finance` picks out priority, date and tags), multi-line tasks, and a side panel to edit text, priority, date, tags, notes and subtasks (with a progress count). Tasks are grouped as Overdue, Today, Next 7 days, Later and No date, with a quick date menu on each task.
- **Better Ideas** — an idea is one block of text that can span several lines, with `#tags`, a ★ star and a status (New, Exploring, Parked, Used). *→ Task* asks for priority and date, and keeps the idea marked Used.
- **Search, filters and shortcuts in Tasks and Ideas** — a search box, tag and priority filter chips, and keyboard shortcuts (N, /, ↑↓, Enter, Space, Del, Esc).
- **Undo and delete confirmation** — deleting a task or idea asks first, and deleting or completing one can be undone.
- **Tag suggestions in In Short** — add suggested tags to the file with one click.
- **Start in Tasks** — a new On Launch option that opens the folder's Tasks view.

### Changed
- **One "New" command** — the ☰ menu has a single *New* (`Ctrl+N`) that creates a file in the Explorer's folder; the separate untitled *New* item is gone. `Ctrl+Shift+N` still works. In Recent Only mode it starts an untitled file.
- **Root folder only Explorer** shows the tag count badge instead of a row of `#tag` pills.
- Removed the app icon from the header, before the folder name.
- **New app icon** — an indigo `.md` wordmark on a rounded square, replacing the document-with-M icon. All sizes regenerated (Windows, Store, Linux, macOS source).
- **Search matches any word** — `Claude Key` now finds files with "Claude" or "Key", with files containing more of the words (side by side, or in the file name) listed first. Use quotes (`"Claude Key"`) for an exact phrase. Every matched word is highlighted, and partial matches show which words are missing.
- **Preview text sizes are consistent** — code (inline and blocks) and table text now follow the body text size instead of fixed sizes, and blockquote text uses the normal text colour.
- **Preview width button** uses a page icon that shows the current width; its tooltip says what a click will do.
- **Shorter ✨ AI menu** — removed *Summarize (TL;DR at top)* and *Suggest tags*.
- AI background tasks (In short, Rename with AI, Suggest Folder) use their own request channel, so they never interrupt a chat reply that's streaming.

### Fixed
- **Renaming no longer overwrites an existing file** — renaming to a name already used in the folder is refused instead of silently replacing the other file. Case-only renames still work.
- **Moving no longer overwrites an existing file** — moving a file (including drag and drop) into a folder that already has a file with the same name is refused instead of replacing it.
- **Delete Folder only deletes empty folders** — the option is always in the folder menu, and the folder is checked on disk first. Previously a folder holding only PDFs, images or other non-Markdown files looked empty and could be sent to the Recycle Bin with its contents; now you get a "Folder is not empty" message instead.
- **Tasks and Ideas in sub-folders** — clicking a `_tasks.md` or `_ideas.md` in any sub-folder now opens its Tasks or Ideas page (the title shows which folder). Before, those files opened as plain text, and the pages only showed the top-level folder's list. The header buttons still show the open folder's list, and *→ Task* adds the task in the idea's own folder.
- **macOS: opening a .md file from Finder showed an empty app** — files sent by Finder (Open With, double-click, drag onto the Dock icon) now open, both when the app is starting and when it's already running.
- **Open file losing its Explorer highlight after saving** — the highlight was restored before the Explorer finished redrawing. Because of this, a second tag added from In Short (or a tag added during rename) could be written to disk and then overwritten by the editor's copy.

---

## [1.1.6] - 2026-10-12

### Fixed
- **Numbered lists keep counting across blank lines** — items separated by blank lines stay in one list (1, 2, 3) instead of each restarting at 1. Applies to bullet, task and nested lists too.
- **Numbered lists keep their starting number** — a list that begins at a number other than 1 (e.g. one resumed at `4.` after a paragraph) is no longer renumbered from 1.
- **Spaced horizontal rules** — `* * *`, `- - -` and `_ _ _` now render as a rule instead of a bullet item.

---

## [1.1.5] - 2026-09-24

### Added
- **"Add folder…" in the header folder dropdown** — opens the folder picker and switches to the chosen folder, right from the recent-folders list.
- **Scratchpad starter template** — an empty Scratchpad now opens with a `## Scratchpad` heading and three note placeholders. An untouched template counts as empty, so closing it never prompts to save.
- **Quick edit in Preview** — double-click a paragraph, heading, list, quote or code block to edit just that block's Markdown in place, without leaving Preview. `Ctrl+Enter` or clicking away saves, `Esc` cancels; `Ctrl+B` / `Ctrl+I` / `Tab` work inside the editor. Double-clicking a table opens the visual table builder instead (tables with unusual syntax fall back to the raw editor). Clearing a block's text removes it. Saved changes join the normal undo history and mark the file as modified, so autosave and version history pick them up. Available in Preview mode only; links, task checkboxes and the code-copy button keep their existing behavior. Can be turned off in Settings → Quick Edit in Preview.
- **✨ AI in the right-click menu** — select text, right-click → ✨ AI: fix grammar, improve, shorten, expand, simplify, change tone, translate, or explain. With nothing selected, it works on the paragraph under the cursor.
- **✨ AI button in the toolbar** — one-click actions for the whole document: summarize (TL;DR at the top), table of contents, fix Markdown formatting, proofread, suggest tags, and simplify.
- **Review before applying** — AI results show the changes (removed text in red, added in green) with Accept, Reject and Retry. Proofread lists each fix separately; suggested tags open in Add Tags for you to confirm.
- **`Ctrl+K` custom prompt** — tell the AI what to do with the selected text.
- **Full right-click menu while editing a block in Preview** — formatting and ✨ AI actions work on the block you double-clicked.

### Changed
- **All AI results appear in the AI Assistant** — right-click and toolbar actions show their result in the chat, so you can follow up (e.g. "make it shorter").
- **New AI Assistant greeting** — a short intro pointing to the ✨ AI actions.
- **Explorer Mode now defaults to Multi-level** for new installs. A mode you already picked is kept.
- **Multi-level Explorer sorts by last modified** — within each folder, files and sub-folders are listed newest first (a folder's time is that of its newest file, at any depth); folders still come before files, with name as tiebreaker. Saving a file moves it (and its parent folders) to the top immediately.
- **Redesigned header folder dropdown** — a *Current* section shows the open folder's name with a short `~`-based path, and a *Recent* section lists other folders by name, most recently opened first, with a compact "opened N ago" time (swapped for the remove button on hover). Rows have a fixed height so hovering no longer shifts them.
- **Header shows the folder name in bold** instead of the full path (full path on hover). "No folder opened" stays muted.
- **Scratchpad save suggests a unique filename** — the Save dialog pre-fills the first line of text plus the date and time (e.g. `Scratchpad-2026-09-24_143205.md`), so saving never collides with an earlier file.
- Switching folders from the dropdown now refreshes that folder's recent-used time.
- Rendered blocks in Preview now carry a `data-line-end` attribute alongside `data-line`, mapping each block to its exact source line range (internal; no visible change).

### Fixed
- Folder names in the recent-folders dropdown are now HTML-escaped.

### Removed
- **Suggested prompt chips** ("For developers") removed from the AI Assistant greeting — replaced by the ✨ AI actions.
- **Open Folder button hidden from the Explorer header** — superseded by "Add folder…" in the header dropdown (still available from the ☰ menu and the welcome screen). Hidden for now, to be removed in a later release.

---

## [1.1.4] - 2026-09-08

### Added
- **Split view mode restored** — Edit, Preview, and Split are back as three toggleable modes, with proportional scroll-sync between the editor and preview panes; `Ctrl+\`` cycles through all three again.
- **Focus mode restored** — hides the Explorer sidebar and switches to Split view for a distraction-free layout; no longer maximizes the window (removed since the AI Assistant is a floating popup now, not a docked panel needing extra space).
- **"Ivory & Slate" theme** — a new light theme (warm ivory background, slate text, steel-blue accent) added to the theme cycle.

### Changed
- **Untitled draft renamed to "Scratchpad"** throughout the app (Recent Files row, Settings → On Launch) — framed as an always-available notes buffer rather than something unsaved and at risk.
- **Autosave is now a true 1-minute interval** instead of a 30-second debounce that reset on every keystroke — a long unbroken typing session now still gets saved periodically. Applies to all open files, not just Scratchpad.
- **Scratchpad closes and restores silently** — no more Save/Discard/Cancel confirmation on app close for the Scratchpad buffer (its content is already autosaved), and no "restored draft" toast on relaunch. Named files with unsaved changes still prompt as before.
- **Light theme border color lightened** further for softer dividers between panes and sections.

### Removed
- **"Light 2" theme** — removed from the theme cycle in favor of Ivory & Slate.
- **"For writers" suggested-prompt group** removed from the AI Assistant's welcome greeting; only the developer-focused prompts remain.

## [1.1.3] - 2026-08-22

### Added
- **Inline syntax highlighting in the editor** — formatting syntax tags (like `**`, `_`, `` ` ``, and links) are now styled directly inside the editor highlight overlay. The formatting markup symbols themselves are partially muted, while the text inside is rendered bold, italic, code, or link styled, matching the visual focus of VS Code.
- **Copy button on preview code blocks** — hovering a code block reveals a small copy-to-clipboard icon in its top-right corner, with a checkmark confirmation after copying.
- **Cycle Explorer Mode from the sidebar label** — clicking "Explorer" now cycles Root folder only → Multi-level → Recent Only directly, instead of opening Settings.

### Changed
- **AI Assistant is now a floating chat popup** instead of a panel docked to the bottom of the window — opened via a new round button fixed to the bottom-right corner. The popup's height now tracks the Edit/Preview area's height as the window is resized (520px minimum).
- **AI Assistant header restyled** with the app's accent "active" tint for better visibility, and its "Clear chat" button was removed (clearing still happens automatically when switching files).
- **Chat input placeholder shortened** — "Ask AI to edit, improve, or rewrite…" is now "Ask AI to make changes…".
- **Explorer sidebar widened** from 250px to 280px.
- **Preview typography resized** — body text down to 13.5px; H1/H2/H3 down to 22px/18px/15px respectively.
- **Preview code block scrollbar** no longer relies on the OS's fade-out overlay indicator — it now reserves its track permanently and reveals color on hover, so it's discoverable without needing to drag first.
- **Light theme ("Snow White") border color darkened** for better visibility of dividers between panes and sections (Light 2 unaffected).

### Removed
- **Split view mode** — Edit and Preview are the only two view modes now; `Ctrl+\`` toggles between them instead of cycling through three.
- **Focus mode** — the header button that hid both sidebars and switched to Split view has been removed.
- **App name in the title bar** — "MoilStack .md" text next to the logo icon was removed from the header.

---

## [1.1.2] - 2026-08-20

### Added
- **Light 2 theme** — a flatter light variant with a blue accent instead of orange.
- **Section block insertion** — wrap the current selection in a fenced Markdown block that renders as a nested, bordered section in the preview.
- **Three new AI provider types** — CLI (run a locally installed, logged-in tool like `claude` or `agy`), Anthropic (native Messages API), and Ollama Cloud (Ollama with an optional API key for remote hosts).
- **Starter AI models on launch** — five ready-to-use models are added automatically on a fresh install, with Claude Haiku set as the default.
- **Incomplete-config warning** — models missing a required field (API key, model name, etc.) now show a "⚠ Incomplete" badge with a tooltip explaining what's missing.
- **Suggested-prompt chips in the chat greeting** — clickable prompt suggestions scoped to the current document.
- **Heading anchors in the preview** — headings now get proper `id`s so a hand-written table of contents can link to them.

### Changed
- **Light theme redesigned** around an indigo accent ("Snow White"), replacing the orange "Claude Warm" palette.
- **Explorer Mode now defaults to "Root folder only"** for new installs.
- **Chat now defaults to Edit mode** instead of Ask mode.

### Fixed
- **Model-picker dropdown no longer gets clipped** at the bottom of the chat header.
- **Copy button on AI edit bubbles now copies the actual response** instead of placeholder badge text.
- **Split view scroll sync** is now exact at both ends and animates smoothly instead of jumping.

---

## [1.1.1] - 2026-07-25

### Added
- **Split view with synchronized scrolling** — a new Split mode sits between Edit and Preview; `Ctrl+\`` now cycles Edit → Split → Preview, and scrolling either pane scrolls the other to the matching line.
- **Focus mode** — a new header button hides both sidebars, maximizes the window, and switches to Split view for distraction-free writing; toggling it off restores the previous layout.
- **"Open first file in Explorer" launch option** — Settings → Editor → On Launch adds a third choice that opens the top-most file in the active Explorer folder on startup (falls back to the Recents screen if none is open).
- **Persisted untitled draft** — the untitled buffer is now continuously saved to `<userData>/backups/untitled-draft.md` instead of only being recovered after a crash, so it's restored exactly as left even after a normal close.
- **Version History panel** — right-click any file → "Version History…" to browse and restore prior backup snapshots.
- **"Update" indicator in the header** — an "Update" button next to Toggle Explorer/AI Assistant appears when a newer GitHub release is published.

### Changed
- **Automatic backups now cover every save, not just AI edits** — manual saves and autosave both snapshot the prior content first.
- **New-release toast repositioned and auto-hides** — moved to bottom-center and now fades out on its own after a few seconds.

### Fixed
- **File preview stripping non-frontmatter text** — a leading `---`…`---` block is now only treated as YAML frontmatter if it actually contains YAML.
- **Explorer tag pills not updating immediately after save** — saving now refreshes the sidebar's `#tag` pills right away instead of requiring a minimize/restore.
- **Pre-update untitled drafts orphaned by the new file-backed draft storage** — a one-time migration recovers any draft left behind in `localStorage` from before the update.

---

## [1.1.0] - 2026-07-18

### Added
- **Copy / Paste in the editor context menu** — added as a new group at the top, above the formatting options, with `Ctrl C` / `Ctrl V` shown as hints
- **Ctrl+Shift+N — New File (Explorer)** — creates a file on disk in the active Explorer folder (prompting to open a folder first if none is active), distinct from Ctrl+N's in-memory untitled buffer; also added to the hamburger menu
- **File tagging** — right-click → "Add Tags…" opens a small modal to add/edit a file's tags, stored in its YAML frontmatter (`tags: [work, project]`); pre-fills with existing tags and preserves cursor position in the document body when saved
  - Tags are shown as `#tag` pills next to filenames in Root folder only Explorer mode
  - Search by tag with `#tag` or `tag:name` in the header search box — works across Multi-level, Root-only, and Custom (Recents) explorer modes, matching only real frontmatter tags rather than plain text
  - Settings → File Explorer now explains the frontmatter format and search syntax directly in the Explorer Mode description
- **Quick jump to Explorer settings** — clicking the "Explorer" label in the sidebar header (now shown with a small gear icon) opens Settings, switches to the Explorer tab, and scrolls to/highlights the Explorer Mode row
- **Remove recent folders** — a hover-revealed × button now lets you remove a folder from the recents list without switching to it first, in both the Welcome screen's Recents list and the header folder-path dropdown

### Changed
- **Editor context menu decluttered** — removed Bullet List and Numbered List (they only ever applied to the first level and behaved inconsistently on nested lists) and Divider/horizontal-rule; users can still type Markdown list/`---` syntax directly
- **File tags are frontmatter-only** — dropped the inline `#hashtag`-in-body fallback for tag detection (it produced false positives from URLs, anchors, and code); a file's tags now only come from an explicit `tags:` field in YAML frontmatter
- **Image toolbar/context-menu action** — selected text now becomes the image's alt text (`![alt](url)`), matching how the Link action already worked, instead of incorrectly becoming the image path

### Fixed
- **Ctrl+Z not undoing context-menu formatting actions** — Bold, Italic, Strikethrough, headings, lists, blockquote, code block, and table insert now push an undo snapshot before editing, so Ctrl+Z correctly reverts them (previously these used a text-insertion method that the browser's native undo history didn't track)
- **Long tag lists squeezing the filename out of view** — in Root folder only Explorer mode, a file with several tags could shrink its filename down to nothing; the filename now keeps a minimum width and the tag list clips instead
- **"Untitled (unsaved)" row disappearing after Save As** — the Recent Files sidebar now always shows an "Untitled (unsaved)" row, so there's a one-click way back to a blank document after saving instead of having to press Ctrl+N again

---

## [1.0.1] - 2026-07-08

### Added
- **Notepad-style untitled files** — Ctrl+N now creates an in-memory untitled document that works regardless of whether a folder is open or the Explorer sidebar is visible
- **Save As uses the native OS dialog** — saving an untitled file now opens the system Save dialog directly, pre-pointed at the active folder with a filename suggested from the document's first line of text, instead of a custom in-app modal
- **"On Launch" setting** — Settings → Editor lets you choose whether the app opens to the Recents screen or straight into a new untitled file
- **"Custom (no folder)" Explorer mode** — Settings → File Explorer adds a third mode that hides the folder tree entirely; Recent Files becomes the sidebar's only content and the sole way to reopen something
- **Recent Files section** — a new section at the bottom of the Explorer sidebar tracks the current untitled draft plus files opened via Ctrl+N, Windows Explorer, or the "Open in New Window" context-menu action; entries persist until removed with the row's × button (hover to reveal), independent of which folder is currently active
  - Capped at 5 visible rows with a scrollbar beyond that, plus a count badge
  - Multi-level / Root folder only modes show it as a collapsible accordion with single-line icon+filename rows
  - Custom mode shows it full-height with a second-line content preview per row

### Fixed
- **Ctrl+N silently discarding unsaved content** — pressing Ctrl+N with unsaved text in the current untitled buffer now prompts Save / Discard / Cancel instead of clearing it
- **Unsaved untitled files lost on close** — closing the window (or switching to another file) without saving now persists the untitled buffer as a recoverable draft, restored automatically (with a toast) the next time the app opens
- **Save As changing the Explorer's active folder** — picking a different folder in the Save dialog no longer navigates the sidebar away from the folder you were browsing
- **False "file was deleted or moved outside the app" notification** — this could incorrectly fire right after saving or opening a file that lives outside the currently active folder (e.g. Save As to another location); the check now only applies to files that are actually supposed to be inside the active folder's tree
- **Sidebar hiding on single-file opens** — opening a file via Ctrl+O, the "Open File" button, Windows Explorer, or "Open in New Window" from the context menu no longer hides or resets the Explorer sidebar; it now stays visible until explicitly toggled off from the header icon
- **Editor toolbar buttons** — bold, italic, links, headings, lists, quotes, code blocks, and horizontal rules now insert text using a more modern, reliable method, so the syntax highlighting and "unsaved changes" indicator always stay accurate
- **Table Builder** — inserting or updating a table now uses the same more reliable text-insertion method
- **Copy AI response** — the "Copy" button on AI chat replies now relies solely on the system clipboard API for a more consistent copy experience
- **Save / export error messages** — failures now show as a small toast notification instead of a disruptive popup dialog
- Renamed a leftover temporary file that still used the app's old name ("MarkFlow") to use the correct "MoilStack" name
- **Dark theme on first launch** — the app now opens in dark mode by default when no theme preference has been set yet, instead of light mode
- **Flash of light theme on launch** — fixed a brief flash of the light theme before the dark theme appeared when starting the app
- **Startup flicker** — the app window no longer briefly shows an unstyled, oversized version of the toolbar icons while it finishes loading; the window now stays hidden until everything is fully rendered

---

## [1.0.0-beta.2] - 2026-07-05

### Changed
- **Custom title bar** — the app now has its own title bar that matches the app's theme, with minimize, maximize, and close buttons built into the header
- **Dark theme — One Half Dark Amethyst** — the dark theme has been refreshed with a new color palette: deeper charcoal background, warm light-gray text, and a violet accent color; headings in the editor and preview each have their own distinct color
- **Recent folders dropdown** — the recent folders list is easier to read, with more spacing between entries, larger text, and a slightly wider dropdown

---

## [1.0.0-beta.1] - 2026-06-22

### Added
- **Recent folders dropdown** — the folder path in the header is now a clickable button; clicking it opens a dropdown listing the last 10 unique folders (most recent first) for quick switching without going through the hamburger menu
- Recent folder list capacity increased from 5 to 10 entries

### Fixed
- **Task list nested items** — sub-items (`- [ ]` with indented children) now render on their own line below the parent item, matching the behaviour of normal nested ordered/unordered lists; previously they appeared appended inline at the end of the parent label
- **Strikethrough inside task items** — `~~text~~` inside a checkbox item no longer wraps to a new line; all inline formatting (bold, italic, strikethrough, code) is now contained in a single flex child so it flows correctly
- **First-line preview after first save** — in Root folder access mode, a newly created file now shows its first line of content in the sidebar immediately after the first save, without needing to minimize/restore the window
- **Editor scrollbar** — the scrollbar in the editor (Edit mode) is now visible; it had been explicitly hidden via CSS
- **Editor scroll position** — switching to Edit mode now always restores the editor to the top of the document; previously, navigating between files in Preview mode then switching to Edit mode caused the editor to scroll to the bottom of the document
- **OS file open (Windows Explorer double-click)** — opening a file directly from Windows Explorer now switches the sidebar to show the files in that file's parent folder and highlights the file in the tree; previously the sidebar kept showing the previously opened folder

---

## [0.5.0] - 2026-06-14

### Added
- **Visual Table Builder** — right-click context menu → "Table…" opens a modal (80 % of the window) to build Markdown tables without typing pipe syntax by hand
  - Column names and alignment are edited directly in the grid header row; click the **L / C / R** badge on any column to cycle between left, center, and right alignment
  - Data cells use auto-expanding text areas — each cell grows as you type, no manual resizing needed
  - **Tab** moves focus to the next cell; pressing **Tab** on the last cell of the last row automatically appends a new row
  - **+** button at the end of the header row adds a new column; **×** on any column header or row removes it
  - Selecting an existing Markdown table before right-clicking opens the modal pre-filled with the table's data — **Save** replaces the original selection in-place; **Insert** (no prior selection) inserts at the cursor with proper newline padding
  - Modal stays open when clicking outside — closes only via **Cancel**, the **×** header button, or **Escape**
- **File labels** — right-click any file and choose "Label…" to attach a short 3-character label (e.g. WRK, PRD, DEV) with a choice of 8 predefined colors; stored in `<userData>/file-labels.json`, no file content is modified
- Label badge is displayed on the preview line of each flat file card (root-only mode), right-aligned next to the content preview; a small colored dot appears next to filenames in multi-level tree mode
- **Explorer mode setting** — Settings → Explorer lets you switch between two sidebar layouts:
  - *Multi-level*: full collapsible folder tree (default)
  - *Root folder only*: flat list grouped by date (Today / Yesterday / This Week / Month Year) with per-file content preview and tag chips
- **Editor appearance settings** — Settings → Editor exposes:
  - Font size stepper (10–24 px, persisted across sessions)
  - Font family selector (JetBrains Mono, Fira Code, Cascadia Code, Consolas, Courier New, System Monospace)
  - Startup mode (open in Edit or Preview on launch)
  - Live font preview strip that updates as you change settings
- **Window state persistence** — window size and position are saved on close and restored on next launch

### Fixed
- Explorer list no longer stays stale after saving a file — the modified timestamp is updated in the cache immediately so the file re-sorts into the correct date group (Today / Yesterday / This Week) without requiring the app to be restarted

---

## [0.4.0] - 2026-06-08

### Added
- **Global search** — header search box (Ctrl+Shift+F) searches filenames and file content across the open folder
- Results dropdown shows filename + matching content line with query highlighted
- Keyboard navigation in results (↑ / ↓ to move, Enter to open, Escape to dismiss)
- Search triggers after 3 characters with debounce; caps at 30 results

### Fixed
- Selecting a file from search results no longer re-roots the Explorer to the file's immediate parent folder
- Collapsed ancestor folders now automatically expand when a file is opened from search, and the file is correctly highlighted in the tree

---

## [0.3.0] - 2026-06-08

### Added
- **File trash** — move files to the OS Recycle Bin from the context menu
- Header layout redesigned to 3-column grid with search box centered and folder path inline next to the app name
- Explorer section header height aligned with AI Assistant header (42 px with divider)

---

## [0.2.0] - 2026-05-10

### Added
- **Ask / Edit mode toggle** — switch the AI Assistant between Ask (chat) and Edit (apply changes to editor) modes
- **Find & Replace widget** — inline find and replace inside the editor (Ctrl+F / Ctrl+H)
- Markdown table parsing improvements and smarter text insertion in the editor

### Fixed
- Checkbox rendering in Markdown preview and editor sync

---

## [0.1.0] - Initial development build

### Added
- Markdown editor with live preview (Edit / Preview toggle)
- Explorer sidebar with file tree, drag-and-drop, and collapsible folders
- AI Assistant panel with model configuration and streaming responses
- Backup snapshot before AI edits are applied
- Pinned files section in the Explorer
- New Instance and Open in New Window support
- Export to PDF
- Hamburger menu with keyboard shortcuts
- **Sidebar toggles** — independently show/hide the Explorer and AI Assistant panels
- Startup mode preference (restore last sidebar state on launch)
- Recent items management in the hamburger menu

### Fixed
- Folder selection dialog, OS file open via Windows Explorer, and preview typography regressions
- Overlay scroll position now stays in sync with the editor
- Scrollbars hidden inside the editor pane for a cleaner look