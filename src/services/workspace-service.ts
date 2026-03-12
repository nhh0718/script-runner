// Workspace service - handles workspace folder operations
import * as vscode from 'vscode';

export class WorkspaceService {
  private onFoldersChangeCallback: ((folders: vscode.WorkspaceFolder[]) => void) | null = null;
  private disposable: vscode.Disposable | null = null;

  constructor() {
    this.disposable = vscode.workspace.onDidChangeWorkspaceFolders(() => {
      this.notifyFoldersChange();
    });
  }

  getWorkspaceFolders(): readonly vscode.WorkspaceFolder[] {
    return vscode.workspace.workspaceFolders || [];
  }

  getSelectedFolder(): vscode.WorkspaceFolder | null {
    const folders = this.getWorkspaceFolders();
    if (folders.length === 0) {
      return null;
    }
    return folders[0];
  }

  setOnFoldersChange(callback: (folders: readonly vscode.WorkspaceFolder[]) => void): void {
    this.onFoldersChangeCallback = callback as (folders: vscode.WorkspaceFolder[]) => void;
  }

  private notifyFoldersChange(): void {
    if (this.onFoldersChangeCallback) {
      const folders = this.getWorkspaceFolders();
      this.onFoldersChangeCallback([...folders]);
    }
  }

  dispose(): void {
    if (this.disposable) {
      this.disposable.dispose();
      this.disposable = null;
    }
  }
}
