const vscode = acquireVsCodeApi();
let folders = [];
let running = {};
let allExpanded = true;

function init() {
  document.getElementById('folder-select').addEventListener('change', e => {
    vscode.postMessage({ type: 'selectFolder', folderPath: e.target.value || null });
  });
  document.getElementById('refresh-btn').addEventListener('click', () => {
    vscode.postMessage({ type: 'refresh' });
  });
  document.getElementById('toggle-all-btn').addEventListener('click', () => {
    allExpanded = !allExpanded;
    vscode.postMessage({ type: 'toggleAll', expand: allExpanded });
  });
  
  document.getElementById('content').addEventListener('click', e => {
    const btnRun = e.target.closest('.btn-run');
    const btnStop = e.target.closest('.btn-stop');
    const btnRestart = e.target.closest('.btn-restart');
    const folderHeader = e.target.closest('.folder-header');
    
    if (btnRun) {
      const data = btnRun.getAttribute('data-script');
      if (data) vscode.postMessage({ type: 'run', script: JSON.parse(decodeURIComponent(data)) });
      return;
    }
    if (btnStop) {
      const tid = btnStop.getAttribute('data-terminal');
      if (tid) vscode.postMessage({ type: 'stop', terminalId: tid });
      return;
    }
    if (btnRestart) {
      const data = btnRestart.getAttribute('data-script');
      const tid = btnRestart.getAttribute('data-terminal');
      if (data && tid) vscode.postMessage({ type: 'restart', script: JSON.parse(decodeURIComponent(data)), terminalId: tid });
      return;
    }
    if (e.target.closest('.btn-debug')) {
      const btnDebug = e.target.closest('.btn-debug');
      const data = btnDebug.getAttribute('data-script');
      if (data) vscode.postMessage({ type: 'debug', script: JSON.parse(decodeURIComponent(data)) });
      return;
    }
    if (folderHeader) {
      const path = folderHeader.getAttribute('data-path');
      if (path) vscode.postMessage({ type: 'toggleFolder', folderPath: path });
    }
  });

  window.addEventListener('message', event => {
    const msg = event.data;
    if (msg.type === 'scriptList') {
      folders = msg.folders || [];
      render();
    }
    if (msg.type === 'runningScripts') {
      running = msg.running || {};
      render();
    }
  });

  vscode.postMessage({ type: 'ready' });
}

function findRunningTerminalId(script) {
  for (const [tid, runScript] of Object.entries(running)) {
    if (runScript.name === script.name && runScript.folder === script.folder) { return tid; }
  }
  return null;
}

const icons = {
  play: '<svg viewBox="0 0 16 16"><path d="M4 14.5v-13l10.5 6.5s-4.6 2.9-10.5 6.5z"/></svg>',
  stop: '<svg viewBox="0 0 16 16"><path d="M4 4h8v8H4z"/></svg>',
  restart: '<svg viewBox="0 0 16 16"><path d="M8 2a6 6 0 1 0 6 6h-1.5a4.5 4.5 0 1 1-1.3-3.2L9.5 6.5H14V2z"/></svg>',
  chevron: '<svg viewBox="0 0 16 16"><path d="M5.5 13.5l5.5-5.5-5.5-5.5V13.5z"/></svg>',
  debug: '<svg viewBox="0 0 16 16"><path d="M12.5 3.5a1 1 0 0 0-1 1v1H4.5v-1a1 1 0 0 0-2 0v1H1v1.5h1.5v1L1 9.5v1h1.5l.5.5v1a1 1 0 0 0 2 0v-1l.5-.5h5l.5.5v1a1 1 0 0 0 2 0v-1l.5-.5H15v-1l-1.5-1.5v-1H15V5.5h-1.5v-1a1 1 0 0 0-1-1z"/></svg>'
};

function render() {
  const sel = document.getElementById('folder-select');
  const cur = sel.value;
  sel.innerHTML = '<option value="">All Folders</option>';
  folders.forEach(f => {
    const opt = document.createElement('option');
    opt.value = f.path; opt.textContent = f.name;
    sel.appendChild(opt);
  });
  sel.value = cur;

  let html = '';

  // Render Running Scripts
  const runningKeys = Object.keys(running);
  if (runningKeys.length > 0) {
    html += '<div id="running-container">';
    html += '<div class="section-title"><span class="spinner"></span> Running Scripts (' + runningKeys.length + ')</div>';
    
    runningKeys.forEach(tid => {
      const script = running[tid];
      const encodedScript = encodeURIComponent(JSON.stringify(script));
      html += `
        <div class="running-card">
          <div class="running-info">
            <div class="running-name">${script.name}</div>
            <div class="running-path" title="${script.folder}">${script.folderName || script.folder.split(/[\\\\/]/).pop()}</div>
          </div>
          <div class="actions">
            <button class="btn btn-warning btn-restart" data-terminal="${tid}" data-script="${encodedScript}" title="Restart Script">${icons.restart}</button>
            <button class="btn btn-danger btn-stop" data-terminal="${tid}" title="Stop Script">${icons.stop}</button>
          </div>
        </div>
      `;
    });
    html += '</div>';
  }

  // Render Folders
  html += '<div class="section-title">Projects</div>';
  if (folders.length === 0) {
    html += '<div class="empty-state">No scripts found. Open a package.json to get started.</div>';
  } else {
    folders.forEach(folder => {
      const isExp = folder.isExpanded !== false;
      html += `<div class="folder ${isExp ? 'expanded' : ''}">`;
      html += `
        <div class="folder-header" data-path="${folder.path}">
          <span class="folder-icon">${icons.chevron}</span>
          <span class="folder-name" title="${folder.path}">${folder.name}</span>
          <span class="folder-count">${folder.scripts.length}</span>
        </div>
      `;
      html += '<div class="scripts">';
      folder.scripts.forEach(script => {
        const tid = findRunningTerminalId(script);
        const isRun = !!tid;
        const encodedScript = encodeURIComponent(JSON.stringify(script));
        
        html += `<div class="script-item ${isRun ? 'is-running' : ''}">`;
        html += `<div class="script-name" title="${script.name}">${script.name}</div>`;
        html += `<div class="script-cmd" title="${script.command}">${script.command}</div>`;
        
        html += '<div class="actions">';
        if (isRun) {
          html += `<button class="btn btn-warning btn-restart" data-terminal="${tid}" data-script="${encodedScript}" title="Restart">${icons.restart}</button>`;
          html += `<button class="btn btn-danger btn-stop" data-terminal="${tid}" title="Stop">${icons.stop}</button>`;
        } else {
          html += `<button class="btn btn-primary btn-run" data-script="${encodedScript}" title="Run">${icons.play}</button>`;
          html += `<button class="btn btn-debug" data-script="${encodedScript}" title="Debug" style="opacity:0.7">${icons.debug}</button>`;
        }
        html += '</div></div>'; // end actions & script-item
      });
      html += '</div></div>'; // end scripts & folder
    });
  }

  document.getElementById('content').innerHTML = html;
}

// Start
init();
