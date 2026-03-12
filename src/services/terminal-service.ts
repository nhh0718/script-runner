// Terminal service - manages running scripts in terminals via VS Code Tasks API
import * as vscode from 'vscode';
import { Script, RunningScript, PackageManager } from '../types';
import { PackageJsonService } from './package-json-service';

export class TerminalService {
  private executions: Map<string, vscode.TaskExecution> = new Map();
  private runningScripts: Map<string, RunningScript> = new Map();
  private packageJsonService: PackageJsonService;
  private onStatusChangeCallback: ((running: { [key: string]: Script }) => void) | null = null;
  private disposables: vscode.Disposable[] = [];

  constructor() {
    this.packageJsonService = new PackageJsonService();

    // Listen to task start events
    this.disposables.push(
      vscode.tasks.onDidStartTask((event) => {
        // Find if this task belongs to us by checking executions
        // Wait for it to be added to our map, so we don't need to do much here
        // The actual addition happens in runScript when executeTask returns
      })
    );

    // Listen to task end events (this handles Ctrl+C and script exit perfectly)
    this.disposables.push(
      vscode.tasks.onDidEndTask((event) => {
        for (const [taskId, execution] of this.executions.entries()) {
          if (execution.task === event.execution.task) {
            console.log('[TerminalService] Tracked task ended:', taskId);
            this.executions.delete(taskId);
            this.runningScripts.delete(taskId);
            this.notifyStatusChange();
            break;
          }
        }
      })
    );
  }

  setOnStatusChange(callback: (running: { [key: string]: Script }) => void): void {
    console.log('[TerminalService] setOnStatusChange called');
    this.onStatusChangeCallback = callback;
  }

  private notifyStatusChange(): void {
    if (this.onStatusChangeCallback) {
      const running: { [key: string]: Script } = {};
      this.runningScripts.forEach((value, key) => {
        running[key] = value.script;
      });
      this.onStatusChangeCallback(running);
    }
  }

  private generateTerminalId(script: Script): string {
    return `script-runner-${script.folder}-${script.name}`.replace(/[^a-zA-Z0-9]/g, '-');
  }

  runScript(script: Script): string {
    const taskId = this.generateTerminalId(script);

    // Stop existing if running
    if (this.executions.has(taskId)) {
      this.stopScript(taskId);
    }

    const folderUri = vscode.Uri.file(script.folder);
    const workspaceFolder = vscode.workspace.getWorkspaceFolder(folderUri);
    const packageManager = this.packageJsonService.detectPackageManager(script.folder);

    // Create a VS Code Task instead of a raw Terminal
    // We use ShellExecution to run 'npm run scriptName'
    const execution = new vscode.ShellExecution(`${packageManager} run ${script.name}`, { cwd: script.folder });
    
    const task = new vscode.Task(
      { type: 'script-runner', script: script.name, folder: script.folder },
      workspaceFolder || vscode.TaskScope.Workspace,
      script.name,
      'script-runner',
      execution
    );
    task.presentationOptions = {
      reveal: vscode.TaskRevealKind.Always,
      panel: vscode.TaskPanelKind.Dedicated,
      clear: true
    };

    // Execute the task
    vscode.tasks.executeTask(task).then(taskExecution => {
      this.executions.set(taskId, taskExecution);
      this.runningScripts.set(taskId, {
        terminalId: taskId,
        script,
        startTime: Date.now(),
      });
      this.notifyStatusChange();
    });

    // Provide immediate feedback while task spins up
    this.runningScripts.set(taskId, {
      terminalId: taskId,
      script,
      startTime: Date.now(),
    });
    this.notifyStatusChange();

    return taskId;
  }

  stopScript(terminalId: string): void {
    const execution = this.executions.get(terminalId);
    if (execution) {
      execution.terminate();
      this.executions.delete(terminalId);
      this.runningScripts.delete(terminalId);
      this.notifyStatusChange();
    }
  }

  restartScript(script: Script, terminalId: string): void {
    this.stopScript(terminalId);
    setTimeout(() => {
      this.runScript(script);
    }, 600);
  }

  getRunningScripts(): Map<string, RunningScript> {
    return new Map(this.runningScripts);
  }

  isRunning(terminalId: string): boolean {
    return this.runningScripts.has(terminalId);
  }

  dispose(): void {
    this.executions.forEach((execution) => execution.terminate());
    this.executions.clear();
    this.runningScripts.clear();
    this.packageJsonService.dispose();
    this.disposables.forEach((d) => d.dispose());
    this.disposables = [];
  }
}
