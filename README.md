# Kanban Desktop

**English** | [Русский](README.ru.md)

A desktop application for managing tasks on a Kanban board and working with mind maps.
Runs locally; data is stored on the user's computer.

The app has two modes, toggled in the window header:

- **Kanban** — boards, columns and cards for planning tasks.
- **Mind maps** — a mind map editor for visualizing ideas and structures.

## Features

- **Boards.** Multiple boards, switching and a card counter in the sidebar, creating,
  renaming, duplicating and deleting boards.
- **Columns.** Adding, renaming right in the header, drag-and-drop reordering, a WIP limit
  with highlighting when exceeded, clearing and deleting a column.
- **Cards.** Creating right in a column, drag-and-drop within and between columns, description,
  checklist with progress, labels, priority, due date, duplicating, archiving and deleting.
- **Archive.** The rightmost "Archive" column: cards can be dragged into it or archived from
  their menu. Archived cards are grayed out and read-only; they can be restored or deleted
  permanently. Cards kept in the archive longer than the retention setting disappear from the
  column but remain available in the "Archive" window.
- **Search and filters.** Search by title, description and labels, filtering by labels, priority,
  due date (overdue, today, this week, no due date) and checklist state, resetting filters
  in one action.
- **Global search.** The command palette (`Ctrl+K`) searches boards, cards, mind maps and map
  nodes, opens a card on the right board or jumps to a map.
- **Labels.** Configurable names and colors, managed in a separate window.
- **Undo.** History of up to 100 steps (Ctrl+Z / Ctrl+Shift+Z); dragging and card editing are
  merged into a single step.
- **Appearance.** Light, dark and system themes, accent color, board background, compact and
  comfortable card density.
- **Languages.** Russian and English interface; the language is switched in settings. Names of
  new boards, columns, cards, labels and maps inherit the selected language.
- **Mind maps.** Multiple maps, tree branches, adding child and sibling nodes, renaming text,
  collapsing branches, moving nodes by drag-and-drop, moving a branch to the other side, branch
  colors, "two-sided" or "to the right" layout, pan and zoom, export to PNG and SVG.
- **Reminders.** System notifications for cards due "today" or "overdue" (can be disabled in
  settings).
- **Data.** Autosave, export of selected boards and mind maps to JSON, import with validation
  and undo support, synchronization via GitHub Gist or GitLab Snippet.

## Tech stack

| Layer | Technologies |
| --- | --- |
| Shell | Electron 45, electron-vite 6, electron-builder |
| UI | React 19, TypeScript, CSS Modules, lucide-react |
| State | Zustand |
| Drag & Drop | @dnd-kit/core, @dnd-kit/sortable |

## Commands

```bash
npm install          # install dependencies
npm run dev          # run in development mode with HMR
npm run typecheck    # type check (main + renderer)
npm run build        # type check and production build to out/
npm run start        # run the built app
npm run package      # build the app into an unpacked folder dist/
npm run dist         # build the installer in dist/
```

## Architecture

The project is split into three Electron processes and a shared layer of types.

```
src/
├─ shared/              # code shared by main and renderer
│  ├─ types.ts          # data models: Board, Column, Card, Label, Settings…
│  ├─ constants.ts      # priorities, palettes, backgrounds, limits
│  ├─ defaults.ts       # default settings and demo board
│  ├─ i18n.ts           # ru/en dictionaries, declensions and labels
│  ├─ validation.ts     # validation and normalization of untrusted data
│  ├─ export-format.ts  # export format and selection of boards/maps
│  ├─ mindmap-tree.ts   # mind map tree operations
│  ├─ ipc.ts            # IPC channel names and the window.api contract
│  └─ utils.ts          # id, dates, utilities
├─ main/                # main process
│  ├─ index.ts          # app lifecycle
│  ├─ window.ts         # window creation and security
│  ├─ ipc.ts            # IPC handlers: state, export, import, chrome, sync
│  ├─ sync-service.ts   # GitHub Gist and GitLab Snippet sync (token, push/pull)
│  └─ state-repository.ts # atomic write of kanban-data.json in userData
├─ preload/
│  └─ index.ts          # secure contextBridge bridge → window.api
└─ renderer/src/
   ├─ i18n.ts           # useI18n hook: translations tied to the language from settings
   ├─ store/            # Zustand: store, selectors, persistence
   ├─ hooks/            # theme, system theme, hotkeys, reminders, map viewport
   ├─ lib/              # date formatting, cx, map layout, text measurement, map export
   ├─ styles/           # design tokens for light/dark themes, global styles
   └─ components/
      ├─ ui/            # Button, IconButton, Modal, Menu, Toggle, ConfirmDialog
      ├─ layout/        # Titlebar, Sidebar
      ├─ board/         # BoardView, BoardHeader, BoardColumn, CardItem, ArchiveModal, …
      ├─ mindmap/       # MindmapView, MindmapHeader, MindmapCanvas, MindmapNode
      ├─ card/          # CardModal
      └─ settings/      # SettingsModal
```

Key decisions:

- **Unidirectional data flow.** All board and mind map state lives in Zustand;
  components subscribe to the slices they need via selectors. Changes are applied by
  store actions.
- **Two modes.** The active mode (`kanban` / `mindmap`) is stored in state but is not part of
  undo history. The sidebar shows the list for the corresponding mode.
- **Map layout.** Node positions and connector curves are computed by the pure function
  `compileMindmapLayout` from text measurements; DOM nodes and SVG connectors only render
  the result. Pan and zoom live in a separate `useMindmapViewport` hook.
- **History and transactions.** Regular actions immediately create an undo step; dragging,
  open modals and node editing are applied inside `beginTransaction` /
  `commitTransaction`, so a series of changes is rolled back by a single Ctrl+Z.
  `cancelTransaction` restores the state when dragging or editing is cancelled.
- **Persistence.** A debounced store subscription saves state via IPC; the main process writes
  the file atomically (temp file + rename) and keeps a backup copy of a corrupted file.
- **Security.** `contextIsolation`, `sandbox`, navigation and new-window blocking, and a strict
  CSP in production builds are enabled; the renderer talks to the system only via `window.api`.
- **Data validation.** Saved state, imports and IPC data go through
  `sanitizePersistedState`, which fixes links between columns and cards, restores the mind map
  tree (cycles, broken and unreachable nodes), discards invalid values and guarantees
  model integrity.

## Hotkeys

| Combination | Action |
| --- | --- |
| `Ctrl+Z` | Undo |
| `Ctrl+Shift+Z` / `Ctrl+Y` | Redo |
| `Ctrl+F` | Jump to board search |
| `Ctrl+K` | Open the command palette (global search) |
| `Esc` | Close a dialog or menu, or cancel dragging |
| `Enter` | Add a card or checklist item |

### Mind map mode

| Combination | Action |
| --- | --- |
| `Tab` | Add a child node |
| `Enter` | Add a sibling node |
| `F2` | Edit the selected node |
| `Space` | Collapse or expand a branch |
| `Delete` / `Backspace` | Delete the selected branch |
| `←` `→` `↑` `↓` | Navigate between nodes |
| Double-click a node | Edit its text |
| Mouse wheel / drag background | Zoom / pan |
| Drag a node | Move a node or reorder |

## Data storage

State is saved to `kanban-data.json` in the app profile folder (`app.getPath('userData')`).
The path is pinned in `src/main/index.ts` and is the same across all versions:

- Windows: `%APPDATA%\kanban-desktop`
- macOS: `~/Library/Application Support/kanban-desktop`
- Linux: `~/.config/kanban-desktop`

The file lives outside the installation folder; the NSIS installer does not delete it on
uninstall (`deleteAppDataOnUninstall: false`), so reinstalling or upgrading preserves boards,
cards, mind maps and settings. When the window closes and the app exits, the renderer flushes
pending saves and the main process waits for the file write to finish.

Exported JSON contains the wrapper `{ app, version, exportedAt, state }`; `state` includes only
the boards and mind maps selected in the export dialog. Import accepts this wrapper, a "raw"
state, as well as a single board or mind map.

### Synchronization

In settings you can choose a sync service — GitHub Gist or GitLab Snippet — and provide a
personal access token: for GitHub with the `gist` scope, for GitLab with the `api` scope. For
GitLab you can also set a custom server address (default `https://gitlab.com`). The storage ID
field can be left empty — then a new private gist or snippet is created on the first push.
The "Push to cloud" and "Pull from cloud" buttons publish and load the same format as export.
The saved token and storage ID can be cleared with the buttons next to the fields. Autosync
periodically (interval from 1 to 1440 minutes) pushes the current data to the selected service;
pulling from the cloud remains manual. Settings for each service are stored separately; the
token is never passed to the renderer and is kept in `sync-config.json` in the app profile
folder; where possible it is encrypted via the OS `safeStorage`.

## Release

A release is triggered by pushing a tag like `v1.2.3`:

```bash
git tag v1.2.3
git push origin v1.2.3
```

The `.github/workflows/release.yml` workflow builds the Windows installer (NSIS), the macOS
image (DMG, universal) and Linux (AppImage), substitutes the version from the tag and publishes
the files to a GitHub Release. Running manually via `workflow_dispatch` builds artifacts without
creating a release. Builds are unsigned: to sign macOS/Windows builds, add the corresponding
repository secrets.
