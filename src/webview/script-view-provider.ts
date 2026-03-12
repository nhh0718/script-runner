// Script View Provider - WebView for displaying and running scripts
import * as vscode from 'vscode';
import * as path from 'path';
import { Script, ScriptFolder } from '../types';
import { PackageJsonService } from '../services/package-json-service';
import { TerminalService } from '../services/terminal-service';
import { WorkspaceService } from '../services/workspace-service';

export class ScriptViewProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = 'scriptRunner';

  private _view: vscode.WebviewView | null = null;
  private packageJsonService: PackageJsonService;
  private terminalService: TerminalService;
  private workspaceService: WorkspaceService;
  private selectedFolder: string | null = null;
  private folderExpandState: Map<string, boolean> = new Map();
  private allExpanded: boolean = true;

  constructor(
    terminalService: TerminalService,
    packageJsonService: PackageJsonService,
    workspaceService: WorkspaceService
  ) {
    this.terminalService = terminalService;
    this.packageJsonService = packageJsonService;
    this.workspaceService = workspaceService;

    this.terminalService.setOnStatusChange((running) => {
      this.postMessage({ type: 'runningScripts', running });
    });
  }

  public resolveWebviewView(
    webviewView: vscode.WebviewView,
    context: vscode.WebviewViewResolveContext,
    _token: vscode.CancellationToken
  ): void {
    this._view = webviewView;

    const extensionUri = vscode.Uri.file(__dirname);
    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(extensionUri, '..', '..', 'src', 'webview')],
    };

    webviewView.webview.html = this.getHtmlForWebview(webviewView.webview);

    webviewView.webview.onDidReceiveMessage((message) => {
      this.handleMessage(message);
    });

    this.refreshScripts();
  }

  private handleMessage(message: any): void {
    switch (message.type) {
      case 'run':
        if (message.script) {
          this.terminalService.runScript(message.script);
          setTimeout(() => this.refreshScripts(), 100);
        }
        break;
      case 'stop':
        if (message.terminalId) {
          this.terminalService.stopScript(message.terminalId);
          setTimeout(() => this.refreshScripts(), 100);
        }
        break;
      case 'restart':
        if (message.script && message.terminalId) {
          this.terminalService.restartScript(message.script, message.terminalId);
          setTimeout(() => this.refreshScripts(), 100);
        }
        break;
      case 'selectFolder':
        this.selectedFolder = message.folderPath;
        this.refreshScripts();
        break;
      case 'toggleFolder':
        if (message.folderPath) {
          const currentState = this.folderExpandState.get(message.folderPath);
          const newState = currentState === undefined ? false : !currentState;
          this.folderExpandState.set(message.folderPath, newState);
          this.refreshScripts();
        }
        break;
      case 'debug':
        if (message.script) {
          this.terminalService.debugScript(message.script);
        }
        break;
      case 'toggleAll':
        const expand = message.expand as boolean;
        for (const [key] of this.folderExpandState) {
          this.folderExpandState.set(key, expand);
        }
        // Also set any folders not yet in state
        this.allExpanded = expand;
        this.refreshScripts();
        break;
      case 'refresh':
      case 'ready':
        this.refreshScripts();
        break;
    }
  }

  private postMessage(message: any): void {
    if (this._view) {
      this._view.webview.postMessage(message);
    }
  }

  public async refreshScripts(): Promise<void> {
    const workspaceFolders = this.workspaceService.getWorkspaceFolders();
    let allScriptFolders: ScriptFolder[] = [];

    for (const workspaceFolder of workspaceFolders) {
      const nestedFolders = await this.packageJsonService.getAllNestedPackageJsons(
        workspaceFolder,
        this.folderExpandState,
        this.allExpanded
      );
      allScriptFolders.push(...nestedFolders);
    }

    // Filter by selected folder if set
    if (this.selectedFolder) {
      allScriptFolders = allScriptFolders.filter(f => f.path === this.selectedFolder);
    }

    this.postMessage({ type: 'scriptList', folders: allScriptFolders, selectedFolder: this.selectedFolder });

    const running: { [key: string]: Script } = {};
    this.terminalService.getRunningScripts().forEach((value, key) => {
      running[key] = value.script;
    });
    this.postMessage({ type: 'runningScripts', running });
  }

  private getHtmlForWebview(webview: vscode.Webview): string {
    const scriptUri = webview.asWebviewUri(
      vscode.Uri.file(path.join(__dirname, '..', '..', 'src', 'webview', 'script-view.js'))
    );
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { 
      font-family: var(--vscode-font-family); 
      font-size: var(--vscode-font-size); 
      color: var(--vscode-foreground); 
      background: var(--vscode-editor-background); 
      padding: 12px; 
    }
    
    /* Layout & Header */
    .header { display: flex; gap: 8px; margin-bottom: 16px; align-items: center; }
    .search-input {
      flex: 1; padding: 6px 10px; background: var(--vscode-input-background);
      color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border);
      border-radius: 4px; outline: none; transition: border-color 0.2s;
    }
    .search-input:focus { border-color: var(--vscode-focusBorder); }
    
    .btn {
      display: inline-flex; align-items: center; justify-content: center;
      padding: 6px; background: var(--vscode-button-secondaryBackground);
      color: var(--vscode-button-secondaryForeground); border: 1px solid transparent;
      border-radius: 4px; cursor: pointer; transition: all 0.2s; height: 28px; width: 28px;
    }
    .btn:hover { background: var(--vscode-button-secondaryHoverBackground); }
    
    .btn-primary {
      background: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
    }
    .btn-primary:hover { background: var(--vscode-button-hoverBackground); }
    
    .btn-danger { background: var(--vscode-errorForeground); color: white; }
    .btn-danger:hover { background: #d13a3a; }
    
    .btn-warning { background: #d7ba7d; color: #1e1e1e; }
    .btn-warning:hover { background: #b89f6b; }
    
    /* Section Titles */
    .section-title {
      font-size: 11px; text-transform: uppercase; font-weight: 600;
      color: var(--vscode-descriptionForeground); margin: 16px 0 8px 0;
      letter-spacing: 0.5px; display: flex; align-items: center; gap: 6px;
    }
    
    /* Running Scripts Section */
    #running-container { margin-bottom: 24px; }
    .running-card {
      background: var(--vscode-editorWidget-background);
      border: 1px solid var(--vscode-widget-border, #444);
      border-radius: 6px; padding: 10px; margin-bottom: 8px;
      display: flex; align-items: center; gap: 10px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.15);
      border-left: 3px solid var(--vscode-terminalCommandDecoration-successBackground, #4caf50);
    }
    .running-info { flex: 1; min-width: 0; }
    .running-name { font-weight: 600; font-family: var(--vscode-editor-font-family); margin-bottom: 2px; }
    .running-path { font-size: 11px; color: var(--vscode-descriptionForeground); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .spinner {
      width: 12px; height: 12px; border: 2px solid var(--vscode-terminalCommandDecoration-successBackground, #4caf50);
      border-bottom-color: transparent; border-radius: 50%; display: inline-block;
      animation: rotation 1s linear infinite;
    }
    @keyframes rotation { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
    
    /* Folders Section */
    .folder { margin-bottom: 8px; }
    .folder-header {
      display: flex; align-items: center; padding: 8px 10px;
      background: var(--vscode-list-dropBackground, rgba(255,255,255,0.05));
      border-radius: 6px; cursor: pointer; transition: background 0.2s;
      user-select: none;
    }
    .folder-header:hover { background: var(--vscode-list-hoverBackground); }
    .folder-icon { width: 16px; height: 16px; margin-right: 8px; fill: currentColor; opacity: 0.8; transition: transform 0.2s; }
    .folder.expanded .folder-icon { transform: rotate(90deg); }
    .folder-name { font-weight: 600; flex: 1; }
    .folder-count {
      font-size: 11px; background: var(--vscode-badge-background);
      color: var(--vscode-badge-foreground); padding: 2px 6px; border-radius: 10px;
    }
    
    /* Scripts List */
    .scripts { padding-top: 4px; display: none; }
    .folder.expanded .scripts { display: block; }
    .script-item {
      display: flex; align-items: center; padding: 6px 8px 6px 12px;
      border-radius: 4px; margin: 2px 0 2px 14px; gap: 8px;
      border-left: 2px solid transparent;
      transition: background 0.2s;
    }
    .script-item:hover { background: var(--vscode-list-hoverBackground); }
    .script-item.is-running { border-left-color: var(--vscode-terminalCommandDecoration-successBackground, #4caf50); background: var(--vscode-list-inactiveSelectionBackground); }
    
    .script-name { flex: 1; font-family: var(--vscode-editor-font-family); color: var(--vscode-textPreformat-foreground, #ce9178); }
    .script-cmd { flex: 2; color: var(--vscode-descriptionForeground); font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    
    .actions { display: flex; gap: 4px; opacity: 0.6; transition: opacity 0.2s; }
    .script-item:hover .actions { opacity: 1; }
    .running-card .actions { opacity: 1; }
    
    svg { width: 14px; height: 14px; fill: currentColor; }
    
    .empty-state { padding: 30px 10px; text-align: center; color: var(--vscode-descriptionForeground); font-style: italic; }
  </style>
</head>
<body>
  <div class="header">
    <select id="folder-select" class="search-input">
      <option value="">All Folders</option>
    </select>
    <button id="refresh-btn" class="btn btn-primary" title="Refresh Scripts">
      <svg viewBox="0 0 16 16"><path d="M13.5 2l-1.4 1.4A6.9 6.9 0 0 0 8 1a7 7 0 1 0 7 7h-1.5a5.5 5.5 0 1 1-1.6-4L10 5.5H13.5V2z"/></svg>
    </button>
    <button id="toggle-all-btn" class="btn" title="Expand/Collapse All">
      <svg viewBox="0 0 16 16"><path d="M8 1L5 4h6L8 1zm0 14l3-3H5l3 3zM1 8h14" stroke="currentColor" stroke-width="1" fill="none"/></svg>
    </button>
  </div>

  <div id="content">Loading...</div>

  <!-- The JS is injected by script-view-provider.ts (which loads script-view.js) -->
  <script src="${scriptUri}"></script>
</body>
</html>`;
  }
}
