// Extension entry point - activates the Script Runner extension
import * as vscode from 'vscode';
import { ScriptViewProvider } from './webview/script-view-provider';
import { TerminalService } from './services/terminal-service';
import { PackageJsonService } from './services/package-json-service';
import { WorkspaceService } from './services/workspace-service';
import { createScriptCommands } from './commands/script-commands';
import { createRepoCommands } from './commands/repo-commands';

let terminalService: TerminalService;
let packageJsonService: PackageJsonService;
let workspaceService: WorkspaceService;
let scriptViewProvider: ScriptViewProvider;

export function activate(context: vscode.ExtensionContext): void {
  console.log('Script Runner extension activated');

  // Initialize services
  terminalService = new TerminalService();
  packageJsonService = new PackageJsonService();
  workspaceService = new WorkspaceService();

  // Initialize script view provider
  scriptViewProvider = new ScriptViewProvider(
    terminalService,
    packageJsonService,
    workspaceService
  );

  // Create commands
  const scriptCommands = createScriptCommands(
    terminalService,
    packageJsonService,
    () => scriptViewProvider.refreshScripts()
  );

  const repoCommands = createRepoCommands(
    terminalService,
    () => scriptViewProvider.refreshScripts()
  );

  // Register commands
  context.subscriptions.push(
    vscode.commands.registerCommand('scriptRunner.refresh', async () => {
      await scriptViewProvider.refreshScripts();
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('scriptRunner.showOutput', () => {
      vscode.commands.executeCommand('workbench.action.terminal.focus');
    })
  );

  // Register webview view
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      ScriptViewProvider.viewType,
      scriptViewProvider
    )
  );

  // Watch for workspace folder changes
  workspaceService.setOnFoldersChange(() => {
    scriptViewProvider.refreshScripts();
  });

  // Watch package.json files in each folder
  const folders = workspaceService.getWorkspaceFolders();
  folders.forEach((folder) => {
    packageJsonService.watchPackageJson(folder, () => {
      scriptViewProvider.refreshScripts();
    });
  });

  // Clean up on deactivate
  context.subscriptions.push({
    dispose: () => {
      terminalService.dispose();
      packageJsonService.dispose();
      workspaceService.dispose();
    },
  });
}

export function deactivate(): void {
  if (terminalService) {
    terminalService.dispose();
  }
  if (packageJsonService) {
    packageJsonService.dispose();
  }
  if (workspaceService) {
    workspaceService.dispose();
  }
}
