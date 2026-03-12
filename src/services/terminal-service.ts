// Terminal service - manages running scripts via VS Code Tasks API and Debug Sessions
import * as vscode from 'vscode';
import { Script, RunningScript } from '../types';
import { PackageJsonService } from './package-json-service';

export class TerminalService {
  private executions: Map<string, vscode.TaskExecution> = new Map();
  private debugSessions: Map<string, vscode.DebugSession> = new Map();
  private runningScripts: Map<string, RunningScript> = new Map();
  private knownScripts: Map<string, Script> = new Map();
  private packageJsonService: PackageJsonService;
  private onStatusChangeCallback: ((running: { [key: string]: Script }) => void) | null = null;
  private disposables: vscode.Disposable[] = [];

  constructor() {
    this.packageJsonService = new PackageJsonService();

    // Track task (Run) lifecycle — pick up tasks started by IDE's "Rerun Task" button too
    this.disposables.push(
      vscode.tasks.onDidStartTask((event) => {
        const taskDef = event.execution.task.definition;
        if (taskDef.type === 'script-runner' && taskDef.script && taskDef.folder) {
          const script: Script = {
            name: taskDef.script as string,
            command: '',
            folder: taskDef.folder as string,
            folderName: (taskDef.folder as string).split(/[\\/]/).pop() || '',
          };
          const taskId = this.generateTaskId(script);
          this.executions.set(taskId, event.execution);
          this.runningScripts.set(taskId, { terminalId: taskId, script, startTime: Date.now() });
          this.notifyStatusChange();
        }
      })
    );

    this.disposables.push(
      vscode.tasks.onDidEndTask((event) => {
        for (const [taskId, execution] of this.executions.entries()) {
          if (execution.task === event.execution.task) {
            this.executions.delete(taskId);
            this.runningScripts.delete(taskId);
            this.notifyStatusChange();
            break;
          }
        }
      })
    );

    // Track debug session lifecycle
    this.disposables.push(
      vscode.debug.onDidStartDebugSession((session) => {
        // Match session to a pending debug entry (added in debugScript())
        for (const [taskId, rs] of this.runningScripts.entries()) {
          if (session.name === `Debug: ${rs.script.name}` && !this.executions.has(taskId) && !this.debugSessions.has(taskId)) {
            this.debugSessions.set(taskId, session);
            this.notifyStatusChange();
            break;
          }
        }
      })
    );

    this.disposables.push(
      vscode.debug.onDidTerminateDebugSession((session) => {
        for (const [taskId, dbgSession] of this.debugSessions.entries()) {
          if (dbgSession.id === session.id) {
            this.debugSessions.delete(taskId);
            this.runningScripts.delete(taskId);
            this.notifyStatusChange();
            break;
          }
        }
      })
    );
  }

  setOnStatusChange(callback: (running: { [key: string]: Script }) => void): void {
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

  private generateTaskId(script: Script): string {
    return `script-runner-${script.folder}-${script.name}`.replace(/[^a-zA-Z0-9]/g, '-');
  }

  runScript(script: Script): string {
    const taskId = this.generateTaskId(script);
    this.knownScripts.set(taskId, script);

    if (this.executions.has(taskId) || this.debugSessions.has(taskId)) {
      this.stopScript(taskId);
    }

    const folderUri = vscode.Uri.file(script.folder);
    const workspaceFolder = vscode.workspace.getWorkspaceFolder(folderUri);
    const packageManager = this.packageJsonService.detectPackageManager(script.folder);

    const shellExec = new vscode.ShellExecution(`${packageManager} run ${script.name}`, { cwd: script.folder });

    const task = new vscode.Task(
      { type: 'script-runner', script: script.name, folder: script.folder },
      workspaceFolder || vscode.TaskScope.Workspace,
      script.name,
      'script-runner',
      shellExec
    );
    task.presentationOptions = {
      reveal: vscode.TaskRevealKind.Always,
      panel: vscode.TaskPanelKind.Dedicated,
      clear: true,
    };

    // Optimistic UI update
    this.runningScripts.set(taskId, { terminalId: taskId, script, startTime: Date.now() });
    this.notifyStatusChange();

    vscode.tasks.executeTask(task).then((taskExecution) => {
      this.executions.set(taskId, taskExecution);
    });

    return taskId;
  }

  debugScript(script: Script): void {
    const taskId = this.generateTaskId(script) + '-debug';

    if (this.debugSessions.has(taskId)) {
      this.stopScript(taskId);
      return;
    }

    const folderUri = vscode.Uri.file(script.folder);
    const workspaceFolder = vscode.workspace.getWorkspaceFolder(folderUri);
    const packageManager = this.packageJsonService.detectPackageManager(script.folder);

    const debugConfig: vscode.DebugConfiguration = {
      type: 'node',
      request: 'launch',
      name: `Debug: ${script.name}`,
      runtimeExecutable: packageManager,
      runtimeArgs: ['run', script.name],
      cwd: script.folder,
      console: 'integratedTerminal',
      skipFiles: ['<node_internals>/**'],
    };

    // Pre-register in runningScripts so onDidStartDebugSession can match it
    this.runningScripts.set(taskId, { terminalId: taskId, script, startTime: Date.now() });
    this.notifyStatusChange();

    vscode.debug.startDebugging(workspaceFolder, debugConfig).then(
      (started) => {
        if (!started) {
          // Session didn't launch — clean up
          this.runningScripts.delete(taskId);
          this.notifyStatusChange();
          vscode.window.showWarningMessage(
            `Could not start debug session for "${script.name}". Make sure Node.js is installed.`
          );
        }
      },
      (err: Error) => {
        this.runningScripts.delete(taskId);
        this.notifyStatusChange();
        vscode.window.showErrorMessage(`Debug error: ${err.message}`);
      }
    );
  }

  stopScript(terminalId: string): void {
    // Stop task-based run
    const execution = this.executions.get(terminalId);
    if (execution) {
      execution.terminate();
      this.executions.delete(terminalId);
      this.runningScripts.delete(terminalId);
      this.notifyStatusChange();
    }

    // Stop debug session
    const dbgSession = this.debugSessions.get(terminalId);
    if (dbgSession) {
      vscode.debug.stopDebugging(dbgSession);
      this.debugSessions.delete(terminalId);
      this.runningScripts.delete(terminalId);
      this.notifyStatusChange();
    }
  }

  restartScript(script: Script, terminalId: string): void {
    this.stopScript(terminalId);
    const isDebug = terminalId.endsWith('-debug');
    setTimeout(() => {
      if (isDebug) {
        this.debugScript(script);
      } else {
        this.runScript(script);
      }
    }, 600);
  }

  getRunningScripts(): Map<string, RunningScript> {
    return new Map(this.runningScripts);
  }

  getKnownScripts(): Map<string, Script> {
    return new Map(this.knownScripts);
  }

  isRunning(terminalId: string): boolean {
    return this.runningScripts.has(terminalId);
  }

  dispose(): void {
    this.executions.forEach((execution) => execution.terminate());
    this.executions.clear();
    this.debugSessions.forEach((session) => vscode.debug.stopDebugging(session));
    this.debugSessions.clear();
    this.runningScripts.clear();
    this.packageJsonService.dispose();
    this.disposables.forEach((d) => d.dispose());
    this.disposables = [];
  }
}
