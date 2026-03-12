# Script Runner Pro

> 🚀 Scan and run npm/yarn/pnpm scripts from **all** `package.json` files — including nested projects — with a modern sidebar UI, debug support, and one-click actions.

## ✨ Features

### 📂 Nested Project Discovery
Automatically scans **all** `package.json` files in your workspace, including deeply nested subdirectories. Monorepos, multi-package workspaces — everything is discovered and displayed.

### ▶️ Run, Stop & Restart Scripts
Click **Run** to execute a script, **Stop** to terminate it, and **Restart** to rerun it instantly. Status updates in real‑time, including when you press `Ctrl+C` in the terminal.

### 🐛 Debug Mode
Launch any script with a full **VS Code Debug Session** — set breakpoints, inspect variables, step through code. Works with `npm`, `yarn`, and `pnpm` out of the box.

### 🟢 Running Scripts Section
A dedicated section at the top of the sidebar shows all currently running scripts with their folder path, providing quick access to Stop and Restart actions.

### 📁 Collapsible Folders & Expand/Collapse All
Each project folder can be expanded or collapsed individually. Use the **Expand/Collapse All** button in the header to toggle all folders at once.

### 🔄 IDE Rerun Task Support
Tasks started by Script Runner Pro are fully compatible with VS Code's built-in **Rerun Task** button in the terminal panel.

### 🎨 Theme-Aware UI
The sidebar UI automatically adapts to your VS Code theme (light or dark mode) using native CSS variables.

### 📦 Auto Package Manager Detection
Detects whether your project uses `npm`, `yarn`, or `pnpm` based on lock files and runs scripts accordingly.

## Usage

1. Open a workspace containing `package.json` files
2. Click the **Script Runner** icon in the Activity Bar (sidebar)
3. Click ▶️ to **Run** or 🐛 to **Debug** a script
4. Use the folder dropdown to filter by project
5. Use `Ctrl+Shift+R` (`Cmd+Shift+R` on Mac) to refresh the script list

## Requirements

- VS Code 1.85.0 or later
- Compatible with **Cursor**, **Windsurf**, **Antigravity**, and other VS Code‑based IDEs

## License

[MIT](LICENSE)
