// @ts-check
(function () {
  // @ts-ignore acquireVsCodeApi is injected by VS Code.
  const vscode = acquireVsCodeApi();
  /** @param {string} id */
  const $ = (id) => /** @type {any} */ (document.getElementById(id));

  const draft = $('draft');
  const result = $('result');
  const model = $('model');
  const style = $('style');
  const improve = $('improve');
  const cancel = $('cancel');
  const commit = $('commit');
  const toScm = $('toScm');
  const error = $('error');

  // Keep the typed text when the panel is hidden and shown again.
  const state = vscode.getState() || {};
  draft.value = state.draft || '';
  result.value = state.result || '';
  const save = () => vscode.setState({ draft: draft.value, result: result.value, style: style.value });
  draft.addEventListener('input', save);
  result.addEventListener('input', save);
  style.addEventListener('change', save);

  /** @param {string} [text] */
  function showError(text) {
    error.hidden = !text;
    error.textContent = text || '';
  }

  improve.addEventListener('click', () => {
    showError();
    vscode.postMessage({ type: 'improve', draft: draft.value, modelId: model.value, style: style.value });
  });
  cancel.addEventListener('click', () => vscode.postMessage({ type: 'cancel' }));
  $('refresh').addEventListener('click', () => vscode.postMessage({ type: 'refreshModels' }));
  model.addEventListener('change', () => vscode.postMessage({ type: 'selectModel', modelId: model.value }));
  commit.addEventListener('click', () => {
    showError();
    vscode.postMessage({ type: 'commit', message: result.value || draft.value });
  });
  toScm.addEventListener('click', () => vscode.postMessage({ type: 'toScm', message: result.value || draft.value }));

  // Ctrl/Cmd+Enter in the draft runs Improve.
  draft.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !improve.disabled) {
      improve.click();
    }
  });

  window.addEventListener('message', (event) => {
    const msg = event.data;
    switch (msg.type) {
      case 'models': {
        model.replaceChildren(
          ...msg.models.map((/** @type {{id:string,label:string,detail:string}} */ m) => {
            const opt = document.createElement('option');
            opt.value = m.id;
            opt.textContent = m.detail && !m.label.startsWith('SmartCommit') ? `${m.label} (${m.detail})` : m.label;
            return opt;
          })
        );
        model.value = msg.selected;
        style.value = state.style || msg.style;
        break;
      }
      case 'busy':
        improve.disabled = msg.busy;
        commit.disabled = msg.busy;
        cancel.hidden = !msg.busy;
        if (msg.busy) {
          result.value = '';
        }
        break;
      case 'chunk':
        result.value = msg.text;
        break;
      case 'done':
        result.value = msg.text;
        save();
        break;
      case 'error':
        showError(msg.message);
        break;
      case 'committed':
        draft.value = '';
        result.value = '';
        save();
        break;
    }
  });

  vscode.postMessage({ type: 'ready' });
})();
