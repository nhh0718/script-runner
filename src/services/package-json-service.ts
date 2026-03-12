// Package.json service - parses scripts from all nested package.json files
import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { Script, ScriptFolder, PackageManager } from '../types';

export class PackageJsonService {
  private watchers: Map<string, vscode.FileSystemWatcher> = new Map();

  /**
   * Find all package.json files in a workspace folder (recursive, excludes node_modules)
   */
  async getAllNestedPackageJsons(workspaceFolder: vscode.WorkspaceFolder, folderExpandState: Map<string, boolean>, defaultExpanded: boolean = true): Promise<ScriptFolder[]> {
    const pattern = new vscode.RelativePattern(workspaceFolder, '**/package.json');
    const excludePattern = '{**/node_modules/**,**/.git/**}';

    const uris = await vscode.workspace.findFiles(pattern, excludePattern);
    const results: ScriptFolder[] = [];

    for (const uri of uris) {
      const folderPath = path.dirname(uri.fsPath);
      const scripts = await this.getScriptsFromPath(folderPath);
      
      if (scripts.length === 0) continue;

      const relativePath = path.relative(workspaceFolder.uri.fsPath, folderPath);
      const folderName = relativePath === '' 
        ? workspaceFolder.name 
        : `${workspaceFolder.name} / ${relativePath.replace(/\\/g, '/')}`;

      const isExpanded = folderExpandState.get(folderPath) ?? defaultExpanded;

      results.push({
        name: folderName,
        path: folderPath,
        scripts,
        isExpanded,
        relativePath: relativePath || '.',
      });
    }

    // Sort: workspace root first, then alphabetically by relative path
    results.sort((a, b) => {
      if (a.relativePath === '.') return -1;
      if (b.relativePath === '.') return 1;
      return (a.relativePath ?? '').localeCompare(b.relativePath ?? '');
    });

    return results;
  }

  async getScriptsFromPath(folderPath: string): Promise<Script[]> {
    const packageJsonPath = path.join(folderPath, 'package.json');
    try {
      const content = await fs.promises.readFile(packageJsonPath, 'utf-8');
      const packageJson = JSON.parse(content);

      if (!packageJson.scripts || typeof packageJson.scripts !== 'object') {
        return [];
      }

      return Object.entries(packageJson.scripts).map(([name, command]) => ({
        name,
        command: command as string,
        folder: folderPath,
        folderName: path.basename(folderPath),
      }));
    } catch (error: any) {
      if (error.code !== 'ENOENT') {
        console.warn(`[ScriptRunner] Warning: Could not parse package.json in ${folderPath}:`, error.message);
      }
      return [];
    }
  }

  detectPackageManager(folderPath: string): PackageManager {
    if (fs.existsSync(path.join(folderPath, 'pnpm-lock.yaml'))) return 'pnpm';
    if (fs.existsSync(path.join(folderPath, 'yarn.lock'))) return 'yarn';
    return 'npm';
  }

  watchAllPackageJsons(
    folder: vscode.WorkspaceFolder,
    callback: () => void
  ): void {
    const globPattern = new vscode.RelativePattern(folder, '**/package.json');
    const watcher = vscode.workspace.createFileSystemWatcher(globPattern);

    watcher.onDidChange(callback);
    watcher.onDidCreate(callback);
    watcher.onDidDelete(callback);

    this.watchers.set(folder.uri.fsPath, watcher);
  }

  dispose(): void {
    this.watchers.forEach((watcher) => watcher.dispose());
    this.watchers.clear();
  }
}
