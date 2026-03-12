// TypeScript interfaces for Script Runner extension

export interface Script {
  name: string;
  command: string;
  folder: string;
  folderName: string;
}

export interface RunningScript {
  terminalId: string;
  script: Script;
  startTime: number;
}

export interface ScriptFolder {
  name: string;
  path: string;
  scripts: Script[];
  isExpanded: boolean;
  relativePath?: string;
}

export interface ScriptListMessage {
  type: 'scriptList';
  folders: ScriptFolder[];
  selectedFolder: string | null;
}

export interface RunningScriptsMessage {
  type: 'runningScripts';
  running: { [terminalId: string]: Script };
}

export interface RunScriptMessage {
  type: 'run';
  script: Script;
}

export interface StopScriptMessage {
  type: 'stop';
  terminalId: string;
}

export interface RestartScriptMessage {
  type: 'restart';
  script: Script;
  terminalId: string;
}

export interface SelectFolderMessage {
  type: 'selectFolder';
  folderPath: string | null;
}

export interface WebviewMessage {
  type: 'scriptList' | 'runningScripts' | 'run' | 'stop' | 'restart' | 'selectFolder' | 'debug';
  folders?: ScriptFolder[];
  selectedFolder?: string | null;
  script?: Script;
  terminalId?: string;
  folderPath?: string | null;
}

export type PackageManager = 'npm' | 'yarn' | 'pnpm';
