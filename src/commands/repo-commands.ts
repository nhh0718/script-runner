// Repo commands - handles refresh and show output commands
import * as vscode from 'vscode';
import { TerminalService } from '../services/terminal-service';

export function createRepoCommands(
  terminalService: TerminalService,
  refreshCallback: () => void
) {
  return {
    async refresh(): Promise<void> {
      refreshCallback();
    },

    showOutput(): void {
      // Focus on the terminal panel
      vscode.commands.executeCommand('workbench.action.terminal.focus');
    },
  };
}
