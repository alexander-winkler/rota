import {
  COLOR_PALETTE,
  LABEL_ERROR,
  MAX_ENTRIES,
  MIN_ENTRIES_TO_SPIN,
  SHARE_HASH_PREFIX,
  SPIN_DURATION_MS,
  SPIN_TARGET_MAX_FRACTION,
  SPIN_TARGET_MIN_FRACTION,
  SVG_NS,
  TEXT,
  TITLE_ERROR,
  VALUE_LIST_ERROR,
  getColor,
} from './constants.js';
import {
  addEntriesFromList,
  addEntry,
  clearHistory,
  createDemoState,
  deleteEntries,
  deleteEntry,
  getEntry,
  moveEntry,
  parseWeight,
  recordSpinResult,
  updateEntryColor,
  updateEntryLabel,
  updateEntryWeight,
  updateRemoveDrawn,
  updateTitle,
  validateLabel,
  validateTitle,
} from './state.js';
import { createId, pickWeighted, randomInt } from './random.js';
import { computeSegments, createSpinPlan } from './wheel-math.js';
import { createWheelView } from './wheel-view.js';
import { decodeShareState, encodeShareState } from './share.js';
import { loadState, saveState } from './storage.js';

const dom = {
  main: document.getElementById('main'),
  notices: document.getElementById('notices'),
  pageTitle: document.getElementById('page-title'),
  editTitleButton: document.getElementById('edit-title-button'),
  titleEditor: document.getElementById('title-editor'),
  titleInput: document.getElementById('title-input'),
  titleError: document.getElementById('title-error'),
  settingsButton: document.getElementById('settings-button'),
  settingsPanel: document.getElementById('settings-panel'),
  removeDrawnCheckbox: document.getElementById('remove-drawn-checkbox'),
  shareButton: document.getElementById('share-button'),
  shareStatus: document.getElementById('share-status'),
  shareFallback: document.getElementById('share-fallback'),
  shareUrlInput: document.getElementById('share-url-input'),
  wheel: document.getElementById('wheel'),
  spinButton: document.getElementById('spin-button'),
  spinHint: document.getElementById('spin-hint'),
  result: document.getElementById('result'),
  liveStatus: document.getElementById('live-status'),
  entryCount: document.getElementById('entry-count'),
  addButton: document.getElementById('add-button'),
  deleteEntriesButton: document.getElementById('delete-entries-button'),
  deleteModeHint: document.getElementById('delete-mode-hint'),
  listLimitHint: document.getElementById('list-limit-hint'),
  emptyState: document.getElementById('empty-state'),
  valueListInput: document.getElementById('value-list-input'),
  valueListButton: document.getElementById('value-list-button'),
  valueListError: document.getElementById('value-list-error'),
  entryList: document.getElementById('entry-list'),
  clearHistoryButton: document.getElementById('clear-history-button'),
  historyEmpty: document.getElementById('history-empty'),
  historyList: document.getElementById('history-list'),
};

const percentFormatter = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
const dateTimeFormatter = new Intl.DateTimeFormat('de-DE', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

const ui = {
  expandedIds: new Set(),
  rotationDeg: 0,
  activeSpin: null,
  result: null,
  deleteMode: false,
  deleteCandidates: new Set(),
  storageMode: 'persistent',
  noticeKeys: new Set(),
  announceFrameId: 0,
  sharePending: false,
};

let storage = getBrowserStorage();
let state;

const wheelView = createWheelView(dom.wheel);

/* --------------------------------------------------------------------------
   Formatierung und kleine DOM-Helfer
   -------------------------------------------------------------------------- */

function formatPercent(share) {
  return `${percentFormatter.format(share * 100)} %`;
}

function formatTimestamp(isoTimestamp) {
  return dateTimeFormatter.format(new Date(isoTimestamp));
}

function createElement(tagName, { className, text, attrs } = {}) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  if (attrs) {
    for (const [name, value] of Object.entries(attrs)) {
      element.setAttribute(name, String(value));
    }
  }
  return element;
}

function createSwatch(colorId) {
  const color = getColor(colorId) ?? COLOR_PALETTE[0];
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'swatch');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');

  const disc = document.createElementNS(SVG_NS, 'circle');
  disc.setAttribute('cx', '12');
  disc.setAttribute('cy', '12');
  disc.setAttribute('r', '10');
  disc.setAttribute('fill', color.hex);
  disc.setAttribute('class', 'swatch__disc');
  svg.append(disc);
  return svg;
}

function getToggleLabel(entry, shareText, expanded) {
  return `Eintrag ${entry.label}, ${shareText}, ${expanded ? 'einklappen' : 'ausklappen'}`;
}

function getCandidateToggleLabel(entry, shareText, isCandidate) {
  return `Eintrag ${entry.label}, ${shareText}, ${
    isCandidate ? 'Löschkandidat' : 'nicht zum Löschen ausgewählt'
  }`;
}

function getMoveLabel(entry, direction, position) {
  return `Eintrag ${entry.label} nach ${direction} verschieben (${position})`;
}

function getDeleteLabel(entry) {
  return `Eintrag ${entry.label} löschen`;
}

function getPositionText(index, total) {
  return `Position ${index + 1} von ${total}`;
}

function findEntryElement(entryId) {
  return (
    Array.from(dom.entryList.children).find(
      (element) => element.dataset.entryId === entryId,
    ) ?? null
  );
}

/* --------------------------------------------------------------------------
   Speicherung und Hinweise
   -------------------------------------------------------------------------- */

function getBrowserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function removeNotice(notice, closeButton) {
  const hadFocus = document.activeElement === closeButton;
  notice.remove();
  dom.notices.hidden = dom.notices.childElementCount === 0;

  if (hadFocus) {
    dom.main.setAttribute('tabindex', '-1');
    dom.main.focus({ preventScroll: true });
    dom.main.addEventListener(
      'blur',
      () => {
        dom.main.removeAttribute('tabindex');
      },
      { once: true },
    );
  }
}

function showNoticeOnce(key, message) {
  if (ui.noticeKeys.has(key)) return;
  ui.noticeKeys.add(key);

  const notice = createElement('div', { className: 'notice' });
  const text = createElement('p', { className: 'notice__text', text: message });
  const close = createElement('button', {
    className: 'notice__close',
    text: '×',
    attrs: { type: 'button', 'aria-label': TEXT.dismissNotice },
  });
  close.addEventListener('click', () => removeNotice(notice, close));

  notice.append(text, close);
  dom.notices.hidden = false;
  dom.notices.append(notice);
}

function enterMemoryMode() {
  ui.storageMode = 'memory';
  showNoticeOnce('storage-unavailable', TEXT.storageUnavailable);
}

function persistState() {
  if (ui.storageMode === 'memory') return;
  const result = saveState(storage, state);
  if (!result.ok) {
    enterMemoryMode();
  }
}

function getShareTokenFromLocation() {
  const hash = window.location.hash;
  if (!hash.startsWith(SHARE_HASH_PREFIX)) return null;
  return hash.slice(SHARE_HASH_PREFIX.length);
}

function clearShareHash() {
  if (!window.location.hash.startsWith(SHARE_HASH_PREFIX)) return;
  try {
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${window.location.search}`,
    );
  } catch {
    return;
  }
}

async function initializeState() {
  const shareToken = getShareTokenFromLocation();
  if (shareToken !== null) {
    const shared = await decodeShareState(shareToken, createId);
    clearShareHash();
    if (shared.ok) {
      state = shared.state;
      persistState();
      return;
    }
    showNoticeOnce('share-invalid', TEXT.shareInvalid);
  }

  const loaded = loadState(storage, { now: () => Date.now() });

  if (loaded.status === 'loaded') {
    state = loaded.state;
    if (loaded.migrated) persistState();
    return;
  }

  if (loaded.status === 'unavailable') {
    state = createDemoState(createId);
    enterMemoryMode();
    return;
  }

  if (loaded.status === 'invalid') {
    state = createDemoState(createId);
    showNoticeOnce(
      'storage-invalid',
      loaded.backupSaved ? TEXT.storageCorruptBackupSaved : TEXT.storageCorrupt,
    );
    return;
  }

  // No saved state yet: seed the demo list and persist it immediately.
  state = createDemoState(createId);
  const saved = saveState(storage, state);
  if (!saved.ok) {
    enterMemoryMode();
  }
}

/* --------------------------------------------------------------------------
   Darstellung
   -------------------------------------------------------------------------- */

function buildWheelAriaLabel(segments) {
  const title = state.title;
  if (segments.length === 0) return `${title} ohne Einträge.`;

  const entries = segments
    .map((segment) => `${segment.entry.label} (${formatPercent(segment.share)})`)
    .join(', ');

  if (segments.length === 1) {
    return `${title} mit 1 Eintrag: ${entries}.`;
  }
  return `${title} mit ${segments.length} Einträgen: ${entries}.`;
}

function renderTitle() {
  dom.pageTitle.textContent = state.title;
  document.title = `${state.title}${TEXT.documentTitleSuffix}`;
  const segments = computeSegments(state.entries);
  wheelView.setAriaLabel(buildWheelAriaLabel(segments));
}

function renderSettings() {
  dom.removeDrawnCheckbox.checked = Boolean(state.removeDrawn);
  dom.removeDrawnCheckbox.disabled = ui.activeSpin !== null;
}

function renderWheel() {
  if (state.entries.length < MIN_ENTRIES_TO_SPIN) {
    ui.rotationDeg = 0;
  }

  const segments = computeSegments(state.entries);
  wheelView.render(segments, {
    rotationDeg: ui.rotationDeg,
    highlightEntryId: ui.result?.entryId ?? null,
    ariaLabel: buildWheelAriaLabel(segments),
  });
}

function renderResult() {
  if (!ui.result) {
    dom.result.hidden = true;
    dom.result.replaceChildren();
    return;
  }

  const text = createElement('span', { className: 'result__text' });
  text.append(
    document.createTextNode(TEXT.wonPrefix),
    createElement('strong', { text: ui.result.label }),
  );
  dom.result.replaceChildren(createSwatch(ui.result.color), text);
  dom.result.hidden = false;
}

function renderHistory() {
  const isEmpty = state.history.length === 0;
  dom.historyEmpty.hidden = !isEmpty;
  dom.clearHistoryButton.setAttribute(
    'aria-disabled',
    String(isEmpty || ui.activeSpin !== null),
  );
  dom.historyList.replaceChildren();

  for (const record of state.history) {
    const item = createElement('li', { className: 'history__item' });
    const label = createElement('span', {
      className: 'history__label',
      text: record.label,
    });
    const time = createElement('time', {
      className: 'history__time',
      text: formatTimestamp(record.at),
      attrs: { datetime: record.at },
    });
    item.append(createSwatch(record.color), label, time);
    dom.historyList.append(item);
  }
}

function updateSpinAvailability() {
  const spinning = ui.activeSpin !== null;
  const count = state.entries.length;
  const canSpin = count >= MIN_ENTRIES_TO_SPIN;

  if (spinning) {
    dom.spinButton.disabled = false;
    dom.spinButton.setAttribute('aria-disabled', 'true');
    dom.spinHint.hidden = true;
    dom.spinHint.textContent = '';
    wheelView.setBusy(true);
    return;
  }

  wheelView.setBusy(false);
  dom.spinButton.setAttribute('aria-disabled', 'false');
  dom.spinButton.disabled = !canSpin;

  if (canSpin) {
    dom.spinHint.hidden = true;
    dom.spinHint.textContent = '';
  } else {
    dom.spinHint.textContent =
      count === 0 ? TEXT.zeroEntriesHint : TEXT.needMoreEntriesHint;
    dom.spinHint.hidden = false;
  }
}

function createEntryElement(entry, index, total, shareText, expanded, isCandidate) {
  const locked = ui.activeSpin !== null;
  const deleteMode = ui.deleteMode;
  const toggleId = `entry-toggle-${entry.id}`;
  const panelId = `entry-panel-${entry.id}`;
  const labelInputId = `entry-label-${entry.id}`;
  const labelErrorId = `entry-label-error-${entry.id}`;
  const weightInputId = `entry-weight-${entry.id}`;
  const weightErrorId = `entry-weight-error-${entry.id}`;
  const positionText = getPositionText(index, total);

  const item = createElement('li', {
    className: `entry${expanded ? ' entry--expanded' : ''}`,
  });
  item.dataset.entryId = entry.id;

  const toggleAttrs = {
    type: 'button',
    id: toggleId,
    'data-action': deleteMode ? 'candidate' : 'toggle',
    'aria-label': deleteMode
      ? getCandidateToggleLabel(entry, shareText, isCandidate)
      : getToggleLabel(entry, shareText, expanded),
  };
  if (deleteMode) {
    toggleAttrs['aria-pressed'] = String(isCandidate);
  } else {
    toggleAttrs['aria-expanded'] = String(expanded);
    toggleAttrs['aria-controls'] = panelId;
  }

  const toggle = createElement('button', {
    className: 'entry__toggle',
    attrs: toggleAttrs,
  });
  toggle.disabled = locked;
  toggle.append(
    createElement('span', {
      className: deleteMode ? 'entry__candidate-dot' : 'entry__chevron',
      attrs: { 'aria-hidden': 'true' },
    }),
    createSwatch(entry.color),
    createElement('span', {
      className: 'entry__label',
      text: entry.label,
      attrs: { 'data-role': 'summary-label' },
    }),
    createElement('span', {
      className: 'entry__share',
      text: shareText,
      attrs: { 'data-role': 'summary-share' },
    }),
  );

  const heading = createElement('h3', { className: 'entry__heading' });
  heading.append(toggle);

  const panel = createElement('div', {
    className: 'entry__panel',
    attrs: {
      id: panelId,
      role: 'region',
      'aria-labelledby': toggleId,
    },
  });
  panel.hidden = !expanded || deleteMode;

  const labelField = createElement('div', { className: 'entry__field' });
  const labelInput = createElement('input', {
    className: 'text-input',
    attrs: {
      id: labelInputId,
      type: 'text',
      autocomplete: 'off',
      'data-field': 'label',
      'aria-describedby': labelErrorId,
    },
  });
  labelInput.value = entry.label;
  labelInput.disabled = locked;
  const labelError = createElement('p', {
    className: 'field-error',
    attrs: { id: labelErrorId, 'data-error': 'label' },
  });
  labelError.hidden = true;
  labelField.append(
    createElement('label', {
      className: 'field-label',
      text: 'Bezeichnung',
      attrs: { for: labelInputId },
    }),
    labelInput,
    labelError,
  );

  const weightField = createElement('div', { className: 'entry__field' });
  const weightInput = createElement('input', {
    className: 'text-input',
    attrs: {
      id: weightInputId,
      type: 'number',
      min: '1',
      max: '100',
      step: '1',
      inputmode: 'numeric',
      'data-field': 'weight',
      'aria-describedby': weightErrorId,
    },
  });
  weightInput.value = String(entry.weight);
  weightInput.disabled = locked;
  const weightError = createElement('p', {
    className: 'field-error',
    attrs: { id: weightErrorId, 'data-error': 'weight' },
  });
  weightError.hidden = true;
  weightField.append(
    createElement('label', {
      className: 'field-label',
      text: 'Gewicht',
      attrs: { for: weightInputId },
    }),
    weightInput,
    weightError,
  );

  const shareField = createElement('div', { className: 'entry__field' });
  const sharePreview = createElement('span', {
    className: 'share-preview',
    text: shareText,
    attrs: { 'data-role': 'share-preview' },
  });
  shareField.append(
    createElement('span', { className: 'field-label', text: 'Anteil' }),
    sharePreview,
  );

  const fieldRow = createElement('div', { className: 'entry__field-row' });
  fieldRow.append(weightField, shareField);

  const colorFieldset = createElement('fieldset', { className: 'color-fieldset' });
  colorFieldset.append(
    createElement('legend', { className: 'field-label', text: 'Farbe' }),
  );
  const colorOptions = createElement('div', { className: 'color-options' });
  for (const color of COLOR_PALETTE) {
    const option = createElement('label', { className: 'color-option' });
    const radio = createElement('input', {
      attrs: {
        type: 'radio',
        name: `entry-color-${entry.id}`,
        value: color.id,
        'data-field': 'color',
      },
    });
    radio.checked = entry.color === color.id;
    radio.disabled = locked;
    option.append(
      radio,
      createSwatch(color.id),
      createElement('span', { className: 'color-option__name', text: color.name }),
    );
    colorOptions.append(option);
  }
  colorFieldset.append(colorOptions);

  const actions = createElement('div', { className: 'entry__actions' });
  const moveUp = createElement('button', {
    className: 'button button--small button--ghost',
    text: 'Nach oben',
    attrs: {
      type: 'button',
      'data-action': 'move-up',
      'aria-label': getMoveLabel(entry, 'oben', positionText),
    },
  });
  moveUp.disabled = locked || index === 0;

  const moveDown = createElement('button', {
    className: 'button button--small button--ghost',
    text: 'Nach unten',
    attrs: {
      type: 'button',
      'data-action': 'move-down',
      'aria-label': getMoveLabel(entry, 'unten', positionText),
    },
  });
  moveDown.disabled = locked || index === total - 1;

  const deleteButton = createElement('button', {
    className: 'button button--small button--danger',
    text: 'Löschen',
    attrs: {
      type: 'button',
      'data-action': 'delete',
      'aria-label': getDeleteLabel(entry),
    },
  });
  deleteButton.disabled = locked;

  actions.append(
    moveUp,
    moveDown,
    deleteButton,
    createElement('span', {
      className: 'entry__position',
      text: positionText,
      attrs: { 'data-role': 'position' },
    }),
  );

  panel.append(labelField, fieldRow, colorFieldset, actions);
  item.append(heading, panel);
  return item;
}

function renderList() {
  const count = state.entries.length;
  const segments = computeSegments(state.entries);
  const locked = ui.activeSpin !== null;
  const deleteMode = ui.deleteMode;

  dom.entryCount.textContent = `${count} ${count === 1 ? 'Eintrag' : 'Einträge'}`;
  const listEditLocked = locked || deleteMode;
  const addLocked = listEditLocked || count >= MAX_ENTRIES;
  dom.addButton.disabled = addLocked;
  dom.valueListInput.disabled = addLocked;
  dom.valueListButton.disabled = addLocked;
  dom.deleteEntriesButton.disabled = locked || count === 0;
  dom.deleteEntriesButton.setAttribute('aria-pressed', String(deleteMode));
  dom.deleteModeHint.hidden = !deleteMode;
  dom.listLimitHint.textContent = TEXT.maxEntriesHint;
  dom.listLimitHint.hidden = count < MAX_ENTRIES;
  dom.emptyState.hidden = count !== 0;
  dom.entryList.replaceChildren();

  state.entries.forEach((entry, index) => {
    const expanded = !deleteMode && ui.expandedIds.has(entry.id);
    const isCandidate = deleteMode && ui.deleteCandidates.has(entry.id);
    dom.entryList.append(
      createEntryElement(
        entry,
        index,
        count,
        formatPercent(segments[index].share),
        expanded,
        isCandidate,
      ),
    );
  });
}

function updateEntrySummaries() {
  const segments = computeSegments(state.entries);
  const items = dom.entryList.children;

  state.entries.forEach((entry, index) => {
    const item = items[index];
    const segment = segments[index];
    if (!item || !segment) return;

    const shareText = formatPercent(segment.share);
    const expanded = ui.expandedIds.has(entry.id);
    const positionText = getPositionText(index, state.entries.length);
    const toggle = item.querySelector('.entry__toggle');

    const summaryLabel = item.querySelector('[data-role="summary-label"]');
    const summaryShare = item.querySelector('[data-role="summary-share"]');
    const sharePreview = item.querySelector('[data-role="share-preview"]');
    if (summaryLabel) summaryLabel.textContent = entry.label;
    if (summaryShare) summaryShare.textContent = shareText;
    if (sharePreview) sharePreview.textContent = shareText;

    if (toggle) {
      toggle.setAttribute('aria-label', getToggleLabel(entry, shareText, expanded));
      const toggleSwatch = toggle.querySelector('.swatch');
      if (toggleSwatch) toggleSwatch.replaceWith(createSwatch(entry.color));
    }

    const moveUp = item.querySelector('[data-action="move-up"]');
    const moveDown = item.querySelector('[data-action="move-down"]');
    const deleteButton = item.querySelector('[data-action="delete"]');
    const position = item.querySelector('[data-role="position"]');
    if (moveUp) moveUp.setAttribute('aria-label', getMoveLabel(entry, 'oben', positionText));
    if (moveDown) {
      moveDown.setAttribute('aria-label', getMoveLabel(entry, 'unten', positionText));
    }
    if (deleteButton) deleteButton.setAttribute('aria-label', getDeleteLabel(entry));
    if (position) position.textContent = positionText;
  });
}

function applyListStateChange(nextState, { rebuildList = false, updateSummaries = false } = {}) {
  if (nextState === state) return false;

  state = nextState;
  ui.result = null;
  persistState();
  renderWheel();
  renderResult();

  if (rebuildList) {
    renderList();
  } else if (updateSummaries) {
    updateEntrySummaries();
  }

  updateSpinAvailability();
  return true;
}

/* --------------------------------------------------------------------------
   Feldvalidierung
   -------------------------------------------------------------------------- */

function setFieldError(input, errorElement, message) {
  input.setAttribute('aria-invalid', 'true');
  errorElement.textContent = message;
  errorElement.hidden = false;
}

function clearFieldError(input, errorElement) {
  input.removeAttribute('aria-invalid');
  errorElement.textContent = '';
  errorElement.hidden = true;
}

function getEntryContext(target) {
  const item = target.closest('.entry');
  if (!item) return null;

  const entryId = item.dataset.entryId;
  const entry = getEntry(state, entryId);
  if (!entry) return null;

  const index = state.entries.findIndex((candidate) => candidate.id === entryId);
  return { item, entryId, entry, index };
}

function handleLabelInput(input) {
  if (ui.activeSpin || ui.deleteMode) return;
  const context = getEntryContext(input);
  if (!context) return;

  const errorElement = context.item.querySelector('[data-error="label"]');
  const validation = validateLabel(input.value, state.entries, context.entryId);

  if (!validation.valid) {
    setFieldError(
      input,
      errorElement,
      TEXT.labelErrors[validation.error] ?? TEXT.labelErrors[LABEL_ERROR.EMPTY],
    );
    return;
  }

  clearFieldError(input, errorElement);
  const nextState = updateEntryLabel(state, context.entryId, input.value);
  applyListStateChange(nextState, { updateSummaries: true });
}

function handleWeightInput(input) {
  if (ui.activeSpin || ui.deleteMode) return;
  const context = getEntryContext(input);
  if (!context) return;

  const errorElement = context.item.querySelector('[data-error="weight"]');
  const parsed = parseWeight(input.value);

  if (!parsed.valid) {
    setFieldError(input, errorElement, TEXT.weightError);
    return;
  }

  clearFieldError(input, errorElement);
  const nextState = updateEntryWeight(state, context.entryId, parsed.value);
  applyListStateChange(nextState, { updateSummaries: true });
}

function handleColorChange(input) {
  if (ui.activeSpin || ui.deleteMode || !input.checked) return;
  const context = getEntryContext(input);
  if (!context) return;

  const nextState = updateEntryColor(state, context.entryId, input.value);
  applyListStateChange(nextState, { updateSummaries: true });
}

function handleFieldBlur(field) {
  const context = getEntryContext(field);
  if (!context) return;

  if (field.dataset.field === 'label') {
    const errorElement = context.item.querySelector('[data-error="label"]');
    if (field.value !== context.entry.label) field.value = context.entry.label;
    clearFieldError(field, errorElement);
    return;
  }

  if (field.dataset.field === 'weight') {
    const errorElement = context.item.querySelector('[data-error="weight"]');
    const storedValue = String(context.entry.weight);
    if (field.value !== storedValue) field.value = storedValue;
    clearFieldError(field, errorElement);
  }
}

function showValueListError(error) {
  dom.valueListInput.setAttribute('aria-invalid', 'true');
  dom.valueListError.textContent =
    TEXT.valueListErrors[error] ?? TEXT.valueListErrors[VALUE_LIST_ERROR.FAILED];
  dom.valueListError.hidden = false;
}

function clearValueListError() {
  dom.valueListInput.removeAttribute('aria-invalid');
  dom.valueListError.textContent = '';
  dom.valueListError.hidden = true;
}

function handleValueListInput() {
  if (ui.activeSpin || ui.deleteMode) return;
  clearValueListError();
}

function handleValueListSubmit() {
  if (ui.activeSpin || ui.deleteMode || state.entries.length >= MAX_ENTRIES) return;

  const result = addEntriesFromList(state, dom.valueListInput.value, createId);
  if (!result.ok) {
    showValueListError(result.error);
    return;
  }

  clearValueListError();
  dom.valueListInput.value = '';
  applyListStateChange(result.state, { rebuildList: true });

  const firstAdded = findEntryElement(result.addedIds[0]);
  firstAdded?.querySelector('.entry__toggle')?.focus();
}

/* --------------------------------------------------------------------------
   Listenaktionen
   -------------------------------------------------------------------------- */

function handleToggle(entryId, item, toggle) {
  if (ui.deleteMode) return;
  const entry = getEntry(state, entryId);
  if (!entry) return;

  const expanded = !ui.expandedIds.has(entryId);
  if (expanded) {
    ui.expandedIds.add(entryId);
  } else {
    ui.expandedIds.delete(entryId);
  }

  const shareText =
    toggle.querySelector('[data-role="summary-share"]')?.textContent ?? '';
  item.classList.toggle('entry--expanded', expanded);
  toggle.setAttribute('aria-expanded', String(expanded));
  toggle.setAttribute('aria-label', getToggleLabel(entry, shareText, expanded));

  const panel = item.querySelector('.entry__panel');
  if (panel) panel.hidden = !expanded;
}

function handleCandidateToggle(entryId, toggle) {
  if (ui.activeSpin || !ui.deleteMode) return;

  const entry = getEntry(state, entryId);
  if (!entry) return;

  const isCandidate = !ui.deleteCandidates.has(entryId);
  if (isCandidate) {
    ui.deleteCandidates.add(entryId);
  } else {
    ui.deleteCandidates.delete(entryId);
  }

  const shareText =
    toggle.querySelector('[data-role="summary-share"]')?.textContent ?? '';
  toggle.setAttribute('aria-pressed', String(isCandidate));
  toggle.setAttribute('aria-label', getCandidateToggleLabel(entry, shareText, isCandidate));
}

function handleDeleteEntries() {
  if (ui.activeSpin) return;

  if (!ui.deleteMode) {
    if (state.entries.length === 0) return;

    ui.deleteMode = true;
    ui.deleteCandidates.clear();
    for (const entry of state.entries) {
      ui.deleteCandidates.add(entry.id);
    }
    ui.expandedIds.clear();
    renderList();
    return;
  }

  const nextState = deleteEntries(state, [...ui.deleteCandidates]);
  const deletedAny = nextState !== state;
  ui.deleteMode = false;
  ui.deleteCandidates.clear();

  if (deletedAny) {
    if (nextState.entries.length < MIN_ENTRIES_TO_SPIN) {
      ui.rotationDeg = 0;
    }
    applyListStateChange(nextState, { rebuildList: true });
    const focusTarget =
      dom.entryList.querySelector('.entry__toggle') ?? dom.addButton;
    focusTarget.focus();
    return;
  }

  renderList();
  dom.deleteEntriesButton.focus();
}

function handleAdd() {
  if (ui.activeSpin || ui.deleteMode || state.entries.length >= MAX_ENTRIES) return;

  const entryId = createId();
  const nextState = addEntry(state, entryId);
  if (nextState === state) return;

  ui.expandedIds.add(entryId);
  applyListStateChange(nextState, { rebuildList: true });

  const item = findEntryElement(entryId);
  const labelInput = item?.querySelector('[data-field="label"]');
  if (labelInput) {
    labelInput.focus();
    labelInput.select();
    labelInput.scrollIntoView({ block: 'nearest' });
  }
}

function handleDelete(entryId) {
  if (ui.activeSpin || ui.deleteMode) return;

  const indexBefore = state.entries.findIndex((entry) => entry.id === entryId);
  if (indexBefore === -1) return;

  const nextState = deleteEntry(state, entryId);
  if (nextState === state) return;

  ui.expandedIds.delete(entryId);
  if (nextState.entries.length < MIN_ENTRIES_TO_SPIN) {
    ui.rotationDeg = 0;
  }

  applyListStateChange(nextState, { rebuildList: true });

  const count = state.entries.length;
  let focusTarget = null;
  if (count > 0) {
    const targetIndex = Math.min(indexBefore, count - 1);
    focusTarget =
      dom.entryList.children[targetIndex]?.querySelector('.entry__toggle') ?? null;
  }
  (focusTarget ?? dom.addButton).focus();
}

function handleMove(entryId, direction) {
  if (ui.activeSpin || ui.deleteMode) return;

  const indexBefore = state.entries.findIndex((entry) => entry.id === entryId);
  if (indexBefore === -1) return;

  const nextState = moveEntry(state, entryId, direction);
  if (nextState === state) return;

  applyListStateChange(nextState, { rebuildList: true });

  const item = findEntryElement(entryId);
  if (!item) return;

  const pressedAction = direction === -1 ? 'move-up' : 'move-down';
  const fallbackAction = direction === -1 ? 'move-down' : 'move-up';
  const pressed = item.querySelector(`[data-action="${pressedAction}"]`);
  const fallback = item.querySelector(`[data-action="${fallbackAction}"]`);
  const focusTarget = pressed && !pressed.disabled ? pressed : fallback;
  focusTarget?.focus();
}

function handleClearHistory() {
  if (ui.activeSpin) return;
  if (dom.clearHistoryButton.getAttribute('aria-disabled') === 'true') return;

  const nextState = clearHistory(state);
  if (nextState === state) return;

  state = nextState;
  persistState();
  renderHistory();
}

function handleListClick(event) {
  const button = event.target.closest('button');
  if (!button || !dom.entryList.contains(button)) return;

  const item = button.closest('.entry');
  if (!item) return;

  const entryId = item.dataset.entryId;
  const action = button.dataset.action;
  if (ui.activeSpin) return;

  if (action === 'candidate') {
    handleCandidateToggle(entryId, button);
    return;
  }

  if (action === 'toggle') {
    handleToggle(entryId, item, button);
    return;
  }

  if (action === 'move-up') handleMove(entryId, -1);
  else if (action === 'move-down') handleMove(entryId, 1);
  else if (action === 'delete') handleDelete(entryId);
}

function handleListInput(event) {
  const field = event.target.closest('[data-field]');
  if (!field) return;

  if (field.dataset.field === 'label') handleLabelInput(field);
  else if (field.dataset.field === 'weight') handleWeightInput(field);
}

function handleListChange(event) {
  const field = event.target.closest('[data-field="color"]');
  if (field) handleColorChange(field);
}

function handleListFocusOut(event) {
  const field = event.target.closest?.('[data-field="label"], [data-field="weight"]');
  if (field) handleFieldBlur(field);
}

function handleListKeydown(event) {
  if (event.key !== 'Enter' || event.isComposing) return;

  const field = event.target.closest?.('[data-field="label"], [data-field="weight"]');
  if (!field) return;

  event.preventDefault();
  // Commit like blur, but keep focus in the field so keyboard users do not
  // land on <body> and lose the visible focus indicator.
  handleFieldBlur(field);
}

/* --------------------------------------------------------------------------
   Konfiguration
   -------------------------------------------------------------------------- */

function handleSettingsClick() {
  const willOpen = dom.settingsPanel.hidden;
  dom.settingsPanel.hidden = !willOpen;
  dom.settingsButton.setAttribute('aria-expanded', String(willOpen));
}

function handleSettingsKeydown(event) {
  if (event.key !== 'Escape' || dom.settingsPanel.hidden) return;

  event.preventDefault();
  dom.settingsPanel.hidden = true;
  dom.settingsButton.setAttribute('aria-expanded', 'false');
  dom.settingsButton.focus();
}

function handleRemoveDrawnChange() {
  if (ui.activeSpin) {
    renderSettings();
    return;
  }

  const nextState = updateRemoveDrawn(state, dom.removeDrawnCheckbox.checked);
  if (nextState !== state) {
    state = nextState;
    persistState();
  }
  renderSettings();
}

/* --------------------------------------------------------------------------
   Titel bearbeiten und Teilen
   -------------------------------------------------------------------------- */

function showTitleError(message) {
  dom.titleInput.setAttribute('aria-invalid', 'true');
  dom.titleError.textContent = message;
  dom.titleError.hidden = false;
}

function clearTitleError() {
  dom.titleInput.removeAttribute('aria-invalid');
  dom.titleError.textContent = '';
  dom.titleError.hidden = true;
}

function openTitleEditor() {
  dom.titleInput.value = state.title;
  clearTitleError();
  dom.titleEditor.hidden = false;
  dom.editTitleButton.setAttribute('aria-expanded', 'true');
  dom.titleInput.focus();
  dom.titleInput.select();
}

function closeTitleEditor({ focusButton = false } = {}) {
  dom.titleInput.value = state.title;
  clearTitleError();
  dom.titleEditor.hidden = true;
  dom.editTitleButton.setAttribute('aria-expanded', 'false');
  if (focusButton) dom.editTitleButton.focus();
}

function handleEditTitleClick() {
  if (dom.titleEditor.hidden) {
    openTitleEditor();
    return;
  }
  closeTitleEditor({ focusButton: true });
}

function handleTitleInput() {
  const validation = validateTitle(dom.titleInput.value);
  if (!validation.valid) {
    showTitleError(
      TEXT.titleErrors[validation.error] ?? TEXT.titleErrors[TITLE_ERROR.EMPTY],
    );
    return;
  }

  clearTitleError();
  const nextState = updateTitle(state, dom.titleInput.value);
  if (nextState === state) return;

  state = nextState;
  persistState();
  renderTitle();
}

function handleTitleKeydown(event) {
  if (event.isComposing) return;
  if (event.key !== 'Enter' && event.key !== 'Escape') return;

  event.preventDefault();
  closeTitleEditor({ focusButton: true });
}

function handleTitleFocusOut(event) {
  if (dom.titleEditor.hidden) return;
  const nextTarget = event.relatedTarget;
  if (
    nextTarget &&
    (dom.titleEditor.contains(nextTarget) || nextTarget === dom.editTitleButton)
  ) {
    return;
  }
  closeTitleEditor();
}

function buildShareUrl(token) {
  return `${window.location.origin}${window.location.pathname}${SHARE_HASH_PREFIX}${token}`;
}

function copyTextLegacy(text) {
  const previousFocus =
    document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const proxy = document.createElement('textarea');
  proxy.value = text;
  proxy.setAttribute('readonly', '');
  proxy.setAttribute('aria-hidden', 'true');
  proxy.setAttribute('tabindex', '-1');
  proxy.className = 'clipboard-proxy';
  document.body.append(proxy);

  let copied = false;
  try {
    proxy.select();
    copied = typeof document.execCommand === 'function' && document.execCommand('copy');
  } catch {
    copied = false;
  }
  proxy.remove();
  if (previousFocus && document.contains(previousFocus)) {
    previousFocus.focus({ preventScroll: true });
  }
  return copied;
}

async function copyTextToClipboard(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return copyTextLegacy(text);
    }
  }
  return copyTextLegacy(text);
}

async function handleShare() {
  if (ui.sharePending) return;

  ui.sharePending = true;
  dom.shareButton.setAttribute('aria-disabled', 'true');
  dom.shareStatus.textContent = '';
  dom.shareFallback.hidden = true;
  dom.shareUrlInput.value = '';

  try {
    const encoded = await encodeShareState(state);
    if (!encoded.ok) {
      dom.shareStatus.textContent = TEXT.shareFailed;
      return;
    }

    const url = buildShareUrl(encoded.token);
    const copied = await copyTextToClipboard(url);
    if (copied) {
      dom.shareStatus.textContent = TEXT.shareCopied;
      return;
    }

    dom.shareStatus.textContent = TEXT.shareFailed;
    dom.shareUrlInput.value = url;
    dom.shareFallback.hidden = false;
    dom.shareUrlInput.focus();
    dom.shareUrlInput.select();
  } catch {
    dom.shareStatus.textContent = TEXT.shareFailed;
  } finally {
    ui.sharePending = false;
    dom.shareButton.setAttribute('aria-disabled', 'false');
  }
}

/* --------------------------------------------------------------------------
   Drehung
   -------------------------------------------------------------------------- */

function prefersReducedMotion() {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function cancelPendingAnnouncement() {
  if (ui.announceFrameId) {
    cancelAnimationFrame(ui.announceFrameId);
    ui.announceFrameId = 0;
  }
}

function announceWinner(label) {
  cancelPendingAnnouncement();
  dom.liveStatus.textContent = '';
  ui.announceFrameId = requestAnimationFrame(() => {
    ui.announceFrameId = 0;
    dom.liveStatus.textContent = `${TEXT.wonPrefix}${label}`;
  });
}

function finishSpin(spin) {
  if (ui.activeSpin !== spin) return;

  ui.rotationDeg = spin.plan.finalRotationDeg;

  const nextState = recordSpinResult(state, spin.winnerId, {
    id: createId(),
    at: new Date().toISOString(),
  });
  if (nextState !== state) {
    const winnerRemoved = nextState.entries.length < state.entries.length;
    state = nextState;
    persistState();

    if (winnerRemoved) {
      ui.expandedIds.delete(spin.winnerId);
      ui.deleteCandidates.delete(spin.winnerId);
      if (state.entries.length < MIN_ENTRIES_TO_SPIN) {
        ui.rotationDeg = 0;
      }
    }
  }

  ui.result = {
    entryId: spin.winnerId,
    label: spin.winnerLabel,
    color: spin.winnerColor,
  };
  ui.activeSpin = null;

  renderWheel();
  renderResult();
  renderList();
  renderHistory();
  renderSettings();
  updateSpinAvailability();
  announceWinner(spin.winnerLabel);
}

function startSpin() {
  if (ui.activeSpin || state.entries.length < MIN_ENTRIES_TO_SPIN) return;

  const segments = computeSegments(state.entries);
  const { index: winnerIndex, entry: winner } = pickWeighted(state.entries);

  const minPercent = Math.round(SPIN_TARGET_MIN_FRACTION * 100);
  const maxPercent = Math.round(SPIN_TARGET_MAX_FRACTION * 100);
  const offsetFraction =
    (minPercent + randomInt(maxPercent - minPercent + 1)) / 100;

  const plan = createSpinPlan({
    segments,
    winnerIndex,
    currentRotationDeg: ui.rotationDeg,
    offsetFraction,
  });

  const spin = {
    plan,
    winnerId: winner.id,
    winnerLabel: winner.label,
    winnerColor: winner.color,
  };

  ui.activeSpin = spin;
  ui.result = null;

  cancelPendingAnnouncement();
  dom.liveStatus.textContent = '';

  // Move focus before list controls become disabled, otherwise some browsers
  // drop focus when the previously focused input is disabled.
  dom.spinButton.focus();

  renderWheel();
  renderResult();
  renderList();
  renderHistory();
  renderSettings();
  updateSpinAvailability();

  const durationMs = prefersReducedMotion() ? 0 : SPIN_DURATION_MS;
  wheelView.spin(plan, {
    durationMs,
    onComplete: () => finishSpin(spin),
  });
}

/* --------------------------------------------------------------------------
   Initialisierung
   -------------------------------------------------------------------------- */

function renderAll() {
  renderTitle();
  renderWheel();
  renderList();
  renderResult();
  renderHistory();
  renderSettings();
  updateSpinAvailability();
}

function bindEvents() {
  dom.editTitleButton.addEventListener('click', handleEditTitleClick);
  dom.titleInput.addEventListener('input', handleTitleInput);
  dom.titleInput.addEventListener('keydown', handleTitleKeydown);
  dom.titleEditor.addEventListener('focusout', handleTitleFocusOut);
  dom.settingsButton.addEventListener('click', handleSettingsClick);
  dom.settingsPanel.addEventListener('keydown', handleSettingsKeydown);
  dom.removeDrawnCheckbox.addEventListener('change', handleRemoveDrawnChange);
  dom.shareButton.addEventListener('click', handleShare);

  dom.spinButton.addEventListener('click', startSpin);
  dom.addButton.addEventListener('click', handleAdd);
  dom.deleteEntriesButton.addEventListener('click', handleDeleteEntries);
  dom.valueListButton.addEventListener('click', handleValueListSubmit);
  dom.valueListInput.addEventListener('input', handleValueListInput);
  dom.clearHistoryButton.addEventListener('click', handleClearHistory);

  dom.entryList.addEventListener('click', handleListClick);
  dom.entryList.addEventListener('input', handleListInput);
  dom.entryList.addEventListener('change', handleListChange);
  dom.entryList.addEventListener('focusout', handleListFocusOut);
  dom.entryList.addEventListener('keydown', handleListKeydown);
}

async function initializeApp() {
  await initializeState();
  renderAll();
  bindEvents();
}

initializeApp();
