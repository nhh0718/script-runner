# Changelog

All notable changes to **Script Runner Pro** will be documented in this file.

## [0.2.0] - 2026-03-31

### Added
- **Nested package.json scanning**: Automatically discovers all `package.json` files in subdirectories (multi-level), not just the workspace root. Each nested project is shown as a separate collapsible folder group.
- **Debug mode**: Added a 🐛 Debug button next to every script. Launches a full VS Code Debug Session with breakpoint support, variable watching, and call stack inspection.
- **Debug session tracking**: Stop and Restart buttons now appear correctly during debug sessions, matching the behavior of regular run sessions.
- **Expand/Collapse All button**: New toggle button in the header bar to expand or collapse all folder groups at once.
- **IDE Rerun Task support**: Registered a `TaskProvider` so VS Code's built-in "Rerun Task" button works correctly with Script Runner tasks, even while a task is still running.

### Fixed
- Fixed rendering issue where the UI was stuck on "Loading..." due to missing `innerHTML` assignment.
- Fixed folder watcher to detect changes in all nested `**/package.json` files, not just root level.

## [0.1.0] - 2026-03-18

### Added
- **Nested package.json scanning**: Automatically discovers all `package.json` files in subdirectories (multi-level), not just the workspace root. Each nested project is shown as a separate folder group in the sidebar.
- **Debug mode**: Added a 🐛 Debug button next to every script. Clicking it launches a full VS Code Debug Session (supports breakpoints, watch variables, call stack). Uses the correct package manager (`npm`/`yarn`/`pnpm`) detected automatically per project.
- **Debug session tracking**: Stop and Restart buttons appear in the UI when a debug session is active, identical to regular run sessions.

## [0.0.1] - 2026-03-12

### Added
- Initial release of Script Runner Pro.
- Automatically scans workspace folders for `package.json` and lists all `scripts`.
- Collapsible folder groups in the sidebar panel.
- Run, Stop, and Restart buttons for each script.
- Dedicated **Running Scripts** section at the top showing active scripts with their folder path.
- Folder filter dropdown to focus on a specific project.
- Auto-detects package manager: `npm`, `yarn`, or `pnpm`.
- Real-time status sync: UI updates correctly when a script finishes or is terminated (including `Ctrl+C`).
- Modern UI using VS Code theme variables for full light/dark mode support.
