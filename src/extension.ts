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

  // Register TaskProvider so VS Code can rerun script-runner tasks
  const buildTask = (scriptName: string, folder: string): vscode.Task => {
    const pm = packageJsonService.detectPackageManager(folder);
    const shellExec = new vscode.ShellExecution(`${pm} run ${scriptName}`, { cwd: folder });
    const folderUri = vscode.Uri.file(folder);
    const workspaceFolder = vscode.workspace.getWorkspaceFolder(folderUri);

    const task = new vscode.Task(
      { type: 'script-runner', script: scriptName, folder: folder },
      workspaceFolder || vscode.TaskScope.Workspace,
      scriptName,
      'script-runner',
      shellExec
    );
    task.presentationOptions = {
      reveal: vscode.TaskRevealKind.Always,
      panel: vscode.TaskPanelKind.Dedicated,
      clear: true,
    };
    return task;
  };

  context.subscriptions.push(
    vscode.tasks.registerTaskProvider('script-runner', {
      provideTasks: () => {
        const tasks: vscode.Task[] = [];
        terminalService.getKnownScripts().forEach((script) => {
          tasks.push(buildTask(script.name, script.folder));
        });
        return tasks;
      },
      resolveTask(task: vscode.Task): vscode.Task | undefined {
        const def = task.definition;
        if (def.type === 'script-runner' && def.script && def.folder) {
          return buildTask(def.script, def.folder);
        }
        return undefined;
      }
    })
  );

  // Watch for workspace folder changes
  workspaceService.setOnFoldersChange(() => {
    scriptViewProvider.refreshScripts();
  });

  // Watch package.json files in each folder
  const folders = workspaceService.getWorkspaceFolders();
  folders.forEach((folder) => {
    packageJsonService.watchAllPackageJsons(folder, () => {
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
