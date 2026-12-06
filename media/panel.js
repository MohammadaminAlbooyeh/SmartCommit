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
  /** 'agent': rewrite a request as a prompt for Claude Code. 'commit': write a commit message. */
  let mode = state.mode || 'agent';

  const save = () => vscode.setState({ draft: draft.value, result: result.value, style, mode });

  const toClaude = $('toClaude');
  function setMode(/** @type {string} */ value) {
    mode = value;
    for (const b of $('mode').querySelectorAll('button')) {
      b.setAttribute('aria-checked', String(b.dataset.mode === value));
    }
    const agent = mode === 'agent';
    $('styleSection').hidden = agent;
    $('commitActions').hidden = agent;
    $('draftLabel').textContent = agent ? 'Your request' : 'Your message';
    $('resultLabel').textContent = agent ? 'Prompt for the agent' : 'Commit message';
    draft.placeholder = agent
      ? 'Write what you want from the agent, in any language.'
      : 'Describe your change in your own words, in any language.\nLeave empty to write one from the staged changes.';
    result.placeholder = agent
      ? 'The improved prompt appears here. You can edit it before sending.'
      : 'The improved message appears here. You can edit it before committing.';
    toClaude.className = agent ? 'primary' : 'secondary';
    updateSendLabel();
    counter.hidden = agent;
    save();
    updateButtons();
  }
  const agentSelect = $('agent');
  function updateSendLabel() {
    const name = agentSelect.selectedOptions[0]?.textContent || 'agent';
    toClaude.textContent = `Send to ${name}`;
    toClaude.title =
      mode === 'agent'
        ? `Put this prompt into ${name}'s chat input, ready to send`
        : `Ask ${name} to commit with this message`;
  }
  agentSelect.addEventListener('change', () => {
    vscode.postMessage({ type: 'selectAgent', agentId: agentSelect.value });
    updateSendLabel();
  });
  $('mode').addEventListener('click', (/** @type {MouseEvent} */ e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest('button');
    if (b) {
      setMode(b.dataset.mode);
    }
  });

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
    $('copyText').disabled = !message;
    $('toClaude').disabled = busy || committing || !message || !$('agent').value;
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
    vscode.postMessage({ type: 'improve', draft: draft.value, modelId: model.value, style, mode });
  });
  $('refresh').addEventListener('click', () => vscode.postMessage({ type: 'refreshModels' }));
  model.addEventListener('change', () => {
    vscode.postMessage({ type: 'selectModel', modelId: model.value });
    onModelChanged();
  });

  // Custom list over the hidden <select>: native option menus cannot fade part of a line.
  const picker = $('picker');
  const pickerButton = $('pickerButton');
  const pickerLabel = $('pickerLabel');
  const pickerList = $('pickerList');

  /** @param {HTMLElement} el @param {string} text @param {string} badge */
  function fillLine(el, text, badge) {
    const name = document.createElement('span');
    name.className = 'picker-name';
    name.textContent = text;
    el.replaceChildren(name);
    if (badge) {
      const tag = document.createElement('span');
      tag.className = 'badge';
      tag.textContent = badge;
      el.appendChild(tag);
    }
  }

  function renderPicker() {
    pickerList.replaceChildren();
    for (const group of model.querySelectorAll('optgroup')) {
      const head = document.createElement('div');
      head.className = 'picker-group';
      head.textContent = group.label;
      pickerList.appendChild(head);
      for (const opt of group.querySelectorAll('option')) {
        const item = document.createElement('div');
        item.className = 'picker-item';
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', String(opt.value === model.value));
        item.dataset.value = opt.value;
        item.tabIndex = -1;
        fillLine(item, opt.textContent, opt.dataset.badge);
        pickerList.appendChild(item);
      }
    }
    const current = model.selectedOptions[0];
    if (current) {
      fillLine(pickerLabel, current.textContent, current.dataset.badge);
    }
  }

  /** @param {boolean} open */
  function setPickerOpen(open) {
    pickerList.hidden = !open;
    pickerButton.setAttribute('aria-expanded', String(open));
    if (open) {
      const sel = pickerList.querySelector('[aria-selected="true"]') || pickerList.querySelector('.picker-item');
      sel?.focus();
      sel?.scrollIntoView({ block: 'nearest' });
    }
  }

  /** @param {string} value */
  function choose(value) {
    model.value = value;
    renderPicker();
    setPickerOpen(false);
    pickerButton.focus();
    model.dispatchEvent(new Event('change'));
  }

  pickerButton.addEventListener('click', () => setPickerOpen(pickerList.hidden));
  pickerList.addEventListener('click', (/** @type {MouseEvent} */ e) => {
    const item = /** @type {HTMLElement} */ (e.target).closest('.picker-item');
    if (item) {
      choose(item.dataset.value);
    }
  });
  pickerList.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
    const items = [...pickerList.querySelectorAll('.picker-item')];
    const i = items.indexOf(/** @type {any} */ (document.activeElement));
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = items[Math.max(0, Math.min(items.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))];
      /** @type {any} */ (next)?.focus();
    } else if ((e.key === 'Enter' || e.key === ' ') && i >= 0) {
      e.preventDefault();
      choose(/** @type {any} */ (items[i]).dataset.value);
    } else if (e.key === 'Escape') {
      setPickerOpen(false);
      pickerButton.focus();
    }
  });
  document.addEventListener('click', (e) => {
    if (!picker.contains(/** @type {Node} */ (e.target))) {
      setPickerOpen(false);
    }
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
    modelChipText.title = opt?.dataset.badge || '';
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
    (page === 'home' ? draft : pickerButton).focus();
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
  $('toClaude').addEventListener('click', () => {
    showError();
    $('sent').textContent = '';
    vscode.postMessage({ type: 'toAgent', message: result.value || draft.value, agentId: agentSelect.value, mode });
  });
  toScm.addEventListener('click', () => vscode.postMessage({ type: 'toScm', message: result.value || draft.value }));
  /** Copies through the extension: the webview clipboard API is not always allowed. */
  function copyResult() {
    const text = result.value || draft.value;
    if (text) {
      vscode.postMessage({ type: 'copy', text });
    }
  }
  $('copy').addEventListener('click', copyResult);
  $('copyText').addEventListener('click', copyResult);

  // Voice: record in the panel, let the extension transcribe in whatever language was spoken.
  const mic = $('mic');
  const voiceStatus = $('voiceStatus');
  /** @type {MediaRecorder | undefined} */
  let recorder;
  let transcribing = false;
  const setVoice = (/** @type {string} */ text) => (voiceStatus.textContent = text);

  async function toggleRecording() {
    if (recorder && recorder.state === 'recording') {
      recorder.stop();
      return;
    }
    if (transcribing) {
      return;
    }
    setVoice('');
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setVoice('Microphone access is blocked in this VS Code panel. Allow the microphone for VS Code in your system privacy settings, then try again.');
      return;
    }
    const chunks = [];
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = (/** @type {BlobEvent} */ e) => chunks.push(e.data);
    recorder.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      mic.classList.remove('recording');
      mic.textContent = '🎤';
      const blob = new Blob(chunks, { type: recorder.mimeType });
      recorder = undefined;
      if (blob.size === 0) {
        setVoice('');
        return;
      }
      transcribing = true;
      setVoice('Transcribing…');
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let binary = '';
      for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      }
      vscode.postMessage({ type: 'transcribe', audio: btoa(binary), mime: blob.type || 'audio/webm' });
    };
    recorder.start();
    mic.classList.add('recording');
    mic.textContent = '⏹';
    setVoice('Listening… click again to stop.');
  }
  mic.addEventListener('click', toggleRecording);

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
          opt.dataset.badge = m.badge || '';
          group.appendChild(opt);
        }
        model.replaceChildren(...groups.values());
        model.value = msg.selected;
        $('templateNote').hidden = !msg.customTemplate;
        styleGroup.classList.toggle('overridden', !!msg.customTemplate);
        renderPicker();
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
      case 'agents':
        agentSelect.replaceChildren(
          ...msg.agents.map((/** @type {{id: string, label: string}} */ a) =>
            Object.assign(document.createElement('option'), { value: a.id, textContent: a.label })
          )
        );
        agentSelect.value = msg.selected;
        agentSelect.hidden = msg.agents.length === 0;
        updateSendLabel();
        updateButtons();
        break;
      case 'transcript': {
        transcribing = false;
        setVoice('');
        const sep = draft.value && !/\s$/.test(draft.value) ? ' ' : '';
        draft.value += sep + msg.text;
        save();
        updateButtons();
        draft.focus();
        break;
      }
      case 'voiceError':
        transcribing = false;
        setVoice('');
        showError(msg.message);
        break;
      case 'copied':
        $('sent').textContent = 'Copied. Paste it anywhere with ⌘V (Ctrl+V).';
        setTimeout(() => ($('sent').textContent = ''), 4000);
        break;
      case 'sent':
        $('sent').textContent = msg.message;
        setTimeout(() => ($('sent').textContent = ''), 6000);
        break;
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
  setMode(mode);
  updateCounter();
  updateButtons();
  vscode.postMessage({ type: 'ready' });
})();
