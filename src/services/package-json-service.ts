// Package.json service - parses scripts from package.json files
import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { Script, PackageManager } from '../types';

export class PackageJsonService {
  private watchers: Map<string, vscode.FileSystemWatcher> = new Map();

  async getScriptsFromFolder(folder: vscode.WorkspaceFolder): Promise<Script[]> {
    const packageJsonPath = path.join(folder.uri.fsPath, 'package.json');

    try {
      const content = await fs.promises.readFile(packageJsonPath, 'utf-8');
      const packageJson = JSON.parse(content);

      if (!packageJson.scripts || typeof packageJson.scripts !== 'object') {
        return [];
      }

      const scripts: Script[] = Object.entries(packageJson.scripts).map(
        ([name, command]) => ({
          name,
          command: command as string,
          folder: folder.uri.fsPath,
          folderName: folder.name,
        })
      );

      return scripts;
    } catch (error: any) {
      if (error.code !== 'ENOENT') {
        console.warn(`[ScriptRunner] Warning: Could not parse package.json in ${folder.name}:`, error.message);
      }
      return [];
    }
  }

  detectPackageManager(folderPath: string): PackageManager {
    if (fs.existsSync(path.join(folderPath, 'pnpm-lock.yaml'))) {
      return 'pnpm';
    }
    if (fs.existsSync(path.join(folderPath, 'yarn.lock'))) {
      return 'yarn';
    }
    return 'npm';
  }

  watchPackageJson(
    folder: vscode.WorkspaceFolder,
    callback: (scripts: Script[]) => void
  ): void {
    const packageJsonPath = path.join(folder.uri.fsPath, 'package.json');
    const globPattern = new vscode.RelativePattern(folder, 'package.json');

    const watcher = vscode.workspace.createFileSystemWatcher(globPattern);

    watcher.onDidChange(async () => {
      const scripts = await this.getScriptsFromFolder(folder);
      callback(scripts);
    });

    this.watchers.set(folder.uri.fsPath, watcher);
  }

  dispose(): void {
    this.watchers.forEach((watcher) => watcher.dispose());
    this.watchers.clear();
  }
}
