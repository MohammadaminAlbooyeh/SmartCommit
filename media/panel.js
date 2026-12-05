// @ts-check
(function () {
  // @ts-ignore acquireVsCodeApi is injected by VS Code.
  const vscode = acquireVsCodeApi();
  /** @param {string} id */
  const $ = (id) => /** @type {any} */ (document.getElementById(id));

  const draft = $('draft');
  const result = $('result');
  const model = $('model');
  const styleGroup = $('style');
  const improve = $('improve');
  const improveLabel = $('improveLabel');
  const commit = $('commit');
  const commitPush = $('commitPush');
  const toScm = $('toScm');
  const error = $('error');
  const counter = $('counter');
  const status = $('status');
  const statusText = $('statusText');
  const homeView = $('homeView');
  const settingsView = $('settingsView');
  const modelChipText = $('modelChipText');
  const modelChipWarn = $('modelChipWarn');
  const sProviderBlock = $('sProviderBlock');
  const sKeyBlock = $('sKeyBlock');
  const sKey = $('sKey');
  const sKeyState = $('sKeyState');
  const sModel = $('sModel');
  const sModelList = $('sModelList');
  const sSaved = $('sSaved');
  const sModelSummary = $('sModelSummary');
  const PROVIDER_PREFIX = 'provider:';
  /** True while the selected provider needs a key and has none stored. */
  let missingKey = false;

  const SUMMARY_LIMIT = 72;
  let busy = false;
  let committing = false;
  let staged = 0;

  // Keep typed text and choices when the panel is hidden and shown again.
  const state = vscode.getState() || {};
  draft.value = state.draft || '';
  result.value = state.result || '';
  let style = state.style || 'conventional';

  const save = () => vscode.setState({ draft: draft.value, result: result.value, style });

  function setStyle(/** @type {string} */ value) {
    style = value;
    for (const b of styleGroup.querySelectorAll('button')) {
      b.setAttribute('aria-checked', String(b.dataset.style === value));
    }
    save();
  }

  function updateCounter() {
    const first = result.value.split('\n')[0];
    counter.textContent = first ? `${first.length}/${SUMMARY_LIMIT}` : '';
    counter.classList.toggle('over', first.length > SUMMARY_LIMIT);
    counter.title = first.length > SUMMARY_LIMIT ? 'The first line is longer than 72 characters' : 'Length of the first line';
  }

  function updateButtons() {
    improve.disabled = false;
    improve.classList.toggle('busy', busy);
    improveLabel.textContent = busy ? 'Stop' : 'Improve ✨';
    improve.title = busy ? 'Stop generating' : 'Improve the message with the selected model';
    const message = (result.value || draft.value).trim();
    commit.disabled = busy || committing || !message || staged === 0;
    commit.title = staged === 0 ? 'Stage some changes first' : 'Commit the staged changes with this message';
    commitPush.disabled = commit.disabled;
    commitPush.title = staged === 0 ? 'Stage some changes first' : 'Commit the staged changes, then push them';
    toScm.disabled = busy || !message;
  }

  /** @param {string} [text] */
  function showError(text) {
    error.hidden = !text;
    error.textContent = text || '';
  }

  draft.addEventListener('input', () => {
    save();
    updateButtons();
  });
  result.addEventListener('input', () => {
    save();
    updateCounter();
    updateButtons();
  });
  styleGroup.addEventListener('click', (/** @type {MouseEvent} */ e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest('button');
    if (b) {
      setStyle(b.dataset.style);
    }
  });

  improve.addEventListener('click', () => {
    if (busy) {
      vscode.postMessage({ type: 'cancel' });
      return;
    }
    if (missingKey) {
      showPage('settings');
      sKey.focus();
      return;
    }
    showError();
    vscode.postMessage({ type: 'improve', draft: draft.value, modelId: model.value, style });
  });
  $('refresh').addEventListener('click', () => vscode.postMessage({ type: 'refreshModels' }));
  model.addEventListener('change', () => {
    vscode.postMessage({ type: 'selectModel', modelId: model.value });
    onModelChanged();
  });

  /** The SmartCommit provider of the selected model, or '' for a VS Code model. */
  const selectedProvider = () => (model.value.startsWith(PROVIDER_PREFIX) ? model.value.slice(PROVIDER_PREFIX.length) : '');

  function onModelChanged() {
    const provider = selectedProvider();
    sProviderBlock.hidden = !provider;
    sSaved.textContent = '';
    $('sError').hidden = true;
    sKey.value = '';
    const opt = model.selectedOptions[0];
    modelChipText.textContent = opt ? `Model: ${opt.textContent}` : 'Choose a model';
    modelChipWarn.textContent = '';
    sModelSummary.textContent = provider ? '' : 'This model comes from VS Code; it needs no key here.';
    if (provider) {
      vscode.postMessage({ type: 'getSettings', provider });
    } else {
      missingKey = false;
    }
  }

  /** @param {'home' | 'settings'} page */
  function showPage(page) {
    homeView.hidden = page !== 'home';
    settingsView.hidden = page !== 'settings';
    (page === 'home' ? draft : model).focus();
  }
  $('openSettings').addEventListener('click', () => showPage('settings'));
  $('modelChip').addEventListener('click', () => showPage('settings'));
  $('back').addEventListener('click', () => showPage('home'));
  $('done').addEventListener('click', () => showPage('home'));

  $('sSave').addEventListener('click', () => {
    const provider = selectedProvider();
    if (provider) {
      showError();
      vscode.postMessage({ type: 'saveSettings', provider, apiKey: sKey.value, model: sModel.value });
    }
  });
  $('sClearKey').addEventListener('click', () => {
    const provider = selectedProvider();
    if (provider) {
      vscode.postMessage({ type: 'clearKey', provider });
    }
  });
  sKey.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
    if (e.key === 'Enter') {
      $('sSave').click();
    }
  });
  commitPush.addEventListener('click', () => {
    showError();
    vscode.postMessage({ type: 'commit', message: result.value || draft.value, push: true });
  });
  commit.addEventListener('click', () => {
    showError();
    vscode.postMessage({ type: 'commit', message: result.value || draft.value });
  });
  toScm.addEventListener('click', () => vscode.postMessage({ type: 'toScm', message: result.value || draft.value }));
  $('copy').addEventListener('click', async () => {
    const text = result.value || draft.value;
    if (text) {
      await navigator.clipboard.writeText(text);
      $('copy').textContent = '✓';
      setTimeout(() => ($('copy').textContent = '⧉'), 1200);
    }
  });

  draft.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !busy) {
      e.preventDefault();
      improve.click();
    }
  });

  window.addEventListener('message', (event) => {
    const msg = event.data;
    switch (msg.type) {
      case 'models': {
        /** @type {Map<string, HTMLOptGroupElement>} */
        const groups = new Map();
        for (const m of msg.models) {
          let group = groups.get(m.group);
          if (!group) {
            group = document.createElement('optgroup');
            group.label = m.group;
            groups.set(m.group, group);
          }
          const opt = document.createElement('option');
          opt.value = m.id;
          opt.textContent = m.detail ? `${m.label} · ${m.detail}` : m.label;
          group.appendChild(opt);
        }
        model.replaceChildren(...groups.values());
        model.value = msg.selected;
        onModelChanged();
        if (!state.style) {
          setStyle(msg.style);
        }
        break;
      }
      case 'status': {
        staged = msg.staged;
        status.classList.toggle('ok', msg.hasRepo && staged > 0);
        status.classList.toggle('warn', !msg.hasRepo || staged === 0);
        const where = msg.multiple && msg.repo ? ` in ${msg.repo}` : '';
        statusText.textContent = !msg.hasRepo
          ? 'No git repository open'
          : staged === 0
          ? `Nothing staged${where} — stage files to commit`
          : `${staged} file${staged === 1 ? '' : 's'} staged${where}`;
        updateButtons();
        break;
      }
      case 'busy':
        busy = msg.busy;
        if (busy) {
          result.value = '';
          updateCounter();
        }
        updateButtons();
        break;
      case 'committing':
        committing = msg.active;
        commitPush.textContent = committing && msg.push ? 'Pushing…' : '⇡ Commit & Push';
        commit.textContent = committing && !msg.push ? 'Committing…' : '✓ Commit';
        updateButtons();
        break;
      case 'chunk':
        result.value = msg.text;
        updateCounter();
        break;
      case 'done':
        result.value = msg.text;
        result.classList.remove('fresh');
        void result.offsetWidth; // restart the highlight animation
        result.classList.add('fresh');
        updateCounter();
        save();
        updateButtons();
        break;
      case 'settings': {
        if (msg.provider !== selectedProvider()) {
          break; // stale reply for a provider no longer selected
        }
        sKeyBlock.hidden = !msg.needsKey;
        missingKey = msg.needsKey && !msg.hasKey;
        sKeyState.textContent = !msg.needsKey ? '' : msg.hasKey ? '✓ saved' : '— not set';
        sKeyState.classList.toggle('ok', msg.hasKey);
        sKey.placeholder = msg.hasKey ? 'Stored. Paste a new key to replace it' : 'Paste your API key';
        $('sClearKey').disabled = !msg.hasKey;
        sModel.value = msg.model;
        sModel.placeholder = msg.defaultModel;
        sModelList.replaceChildren(
          ...msg.suggestions.map((/** @type {string} */ m) => Object.assign(document.createElement('option'), { value: m }))
        );
        modelChipWarn.textContent = missingKey ? '· API key needed' : '';
        break;
      }
      case 'settingsError':
        $('sError').textContent = msg.message;
        $('sError').hidden = false;
        break;
      case 'settingsSaved':
        $('sError').hidden = true;
        sKey.value = '';
        sSaved.textContent = msg.message;
        setTimeout(() => (sSaved.textContent = ''), 2500);
        if (msg.goHome) {
          showPage('home');
        }
        break;
      case 'error':
        showError(msg.message);
        break;
      case 'committed':
        draft.value = '';
        result.value = '';
        updateCounter();
        save();
        updateButtons();
        break;
    }
  });

  setStyle(style);
  updateCounter();
  updateButtons();
  vscode.postMessage({ type: 'ready' });
})();
