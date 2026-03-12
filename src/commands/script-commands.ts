// Script commands - handles run/stop/restart commands from WebView
import * as vscode from 'vscode';
import { TerminalService } from '../services/terminal-service';
import { PackageJsonService } from '../services/package-json-service';
import { Script } from '../types';

export function createScriptCommands(
  terminalService: TerminalService,
  packageJsonService: PackageJsonService,
  refreshCallback: () => void
) {
  return {
    runScript(script: Script): string {
      return terminalService.runScript(script);
    },

    stopScript(terminalId: string): void {
      terminalService.stopScript(terminalId);
    },

    restartScript(script: Script, terminalId: string): void {
      terminalService.restartScript(script, terminalId);
    },

    async refresh(): Promise<void> {
      refreshCallback();
    },

    showOutput(terminalId: string): void {
      const terminals = terminalService.getRunningScripts();
      const running = terminals.get(terminalId);
      if (running) {
        // Show the terminal - we need to access the actual terminal
        // This is handled by the terminal service internally
      }
    },
  };
}
