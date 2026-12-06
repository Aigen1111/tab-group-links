import {
  FORMATS,
  buildGroupList,
  formatGroupTabs,
  makeDownloadFilename,
} from '../lib/formatter.js';

const PREFS_KEY = 'tabGroupLinks.prefs.v1';
const VALID_FORMATS = new Set(Object.values(FORMATS));

const els = {
  content: document.getElementById('content'),
  emptyState: document.getElementById('empty-state'),
  groupList: document.getElementById('group-list'),
  groupCount: document.getElementById('group-count'),
  otherWindowsWrap: document.getElementById('other-windows-wrap'),
  includeOtherWindows: document.getElementById('include-other-windows'),
  showOtherWindowsBtn: document.getElementById('show-other-windows-btn'),
  refreshBtn: document.getElementById('refresh-btn'),
  formatSelect: document.getElementById('format-select'),
  cleanTitleToggle: document.getElementById('clean-title-toggle'),
  previewTitle: document.getElementById('preview-title'),
  warningBadge: document.getElementById('warning-badge'),
  resetPreviewBtn: document.getElementById('reset-preview-btn'),
  previewOutput: document.getElementById('preview-output'),
  copyBtn: document.getElementById('copy-btn'),
  downloadBtn: document.getElementById('download-btn'),
  statusMsg: document.getElementById('status-msg'),
};

const state = {
  groups: [],
  otherWindowsGroupCount: 0,
  selectedGroupId: null,
  format: FORMATS.URL_TITLE,
  cleanSiteName: false,
  includeOtherWindows: false,
  previewEdited: false,
  statusTimer: null,
};

function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (VALID_FORMATS.has(saved?.format)) {
      state.format = saved.format;
    }
    if (typeof saved?.cleanSiteName === 'boolean') {
      state.cleanSiteName = saved.cleanSiteName;
    }
    if (typeof saved?.includeOtherWindows === 'boolean') {
      state.includeOtherWindows = saved.includeOtherWindows;
    }
  } catch {
    // Ignore storage errors and keep defaults.
  }
}

function savePrefs() {
  try {
    localStorage.setItem(
      PREFS_KEY,
      JSON.stringify({
        format: state.format,
        cleanSiteName: state.cleanSiteName,
        includeOtherWindows: state.includeOtherWindows,
      })
    );
  } catch {
    // Ignore storage errors.
  }
}

function pluralize(count, singular, plural) {
  return `${count} ${count === 1 ? singular : plural}`;
}

function setStatus(message, isError = false) {
  if (state.statusTimer) {
    clearTimeout(state.statusTimer);
    state.statusTimer = null;
  }
  els.statusMsg.textContent = message;
  els.statusMsg.classList.toggle('is-error', isError);

  if (message) {
    state.statusTimer = setTimeout(() => {
      els.statusMsg.textContent = '';
      els.statusMsg.classList.remove('is-error');
      state.statusTimer = null;
    }, 2600);
  }
}

async function copyTextToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below if clipboard API rejects.
    }
  }

  const helper = document.createElement('textarea');
  helper.value = text;
  helper.setAttribute('readonly', '');
  helper.style.position = 'fixed';
  helper.style.opacity = '0';
  document.body.appendChild(helper);
  helper.select();

  let ok = false;
  try {
    ok = document.execCommand('copy');
  } finally {
    helper.remove();
  }
  return ok;
}

function getSelectedGroup() {
  return state.groups.find((g) => g.id === state.selectedGroupId) ?? null;
}

function getFormatOptions() {
  return {
    format: state.format,
    cleanSiteName: state.cleanSiteName,
  };
}

function renderPreview() {
  const group = getSelectedGroup();
  if (!group) {
    els.previewOutput.value = '';
    els.copyBtn.disabled = true;
    els.downloadBtn.disabled = true;
    els.warningBadge.hidden = true;
    els.resetPreviewBtn.hidden = true;
    return;
  }

  const generated = formatGroupTabs(group.tabs, getFormatOptions());
  els.previewOutput.value = generated;
  state.previewEdited = false;
  els.resetPreviewBtn.hidden = true;

  els.previewTitle.textContent = `${group.displayTitle} (${pluralize(group.tabs.length, 'enlace', 'enlaces')})`;
  els.copyBtn.disabled = generated.length === 0;
  els.downloadBtn.disabled = generated.length === 0;

  if (group.missingTitleCount > 0 && state.format !== FORMATS.URLS_ONLY) {
    els.warningBadge.hidden = false;
    els.warningBadge.textContent =
      group.missingTitleCount === 1
        ? '1 sin título'
        : `${group.missingTitleCount} sin título`;
    els.warningBadge.title =
      'Alguna pestaña dormida o sin cargar no tiene título todavía; se muestra solo su URL.';
  } else {
    els.warningBadge.hidden = true;
  }
}

function renderGroupList() {
  els.groupList.replaceChildren();
  els.groupCount.textContent = pluralize(state.groups.length, 'grupo', 'grupos');

  for (const group of state.groups) {
    const li = document.createElement('li');
    li.className = 'group-item';
    li.tabIndex = 0;
    li.setAttribute('role', 'option');
    const isSelected = group.id === state.selectedGroupId;
    li.classList.toggle('is-selected', isSelected);
    li.setAttribute('aria-selected', String(isSelected));

    const info = document.createElement('div');
    info.className = 'group-info';

    const dot = document.createElement('span');
    dot.className = 'group-dot';
    dot.style.backgroundColor = group.colorHex;
    dot.setAttribute('aria-hidden', 'true');

    const textWrap = document.createElement('div');
    textWrap.className = 'group-text';

    const name = document.createElement('span');
    name.className = 'group-name';
    if (!group.title) name.classList.add('is-unnamed');
    name.textContent = group.displayTitle;

    const metaParts = [pluralize(group.tabs.length, 'pestaña', 'pestañas')];
    if (group.hasActiveTab) metaParts.push('actual');
    if (group.collapsed) metaParts.push('colapsado');
    if (!group.isCurrentWindow) metaParts.push('otra ventana');

    const meta = document.createElement('span');
    meta.className = 'group-meta';
    meta.textContent = metaParts.join(' · ');

    textWrap.append(name, meta);
    info.append(dot, textWrap);

    const quickCopyBtn = document.createElement('button');
    quickCopyBtn.type = 'button';
    quickCopyBtn.className = 'quick-copy-btn';
    quickCopyBtn.textContent = 'Copiar';
    quickCopyBtn.title = `Copiar enlaces de «${group.displayTitle}»`;

    quickCopyBtn.addEventListener('click', async (event) => {
      event.stopPropagation();
      const text = formatGroupTabs(group.tabs, getFormatOptions());
      const ok = await copyTextToClipboard(text);
      if (ok) {
        quickCopyBtn.textContent = '¡Copiado!';
        quickCopyBtn.classList.add('is-copied');
        setStatus(`Copiado «${group.displayTitle}» (${pluralize(group.tabs.length, 'línea', 'líneas')}).`);
        setTimeout(() => {
          quickCopyBtn.textContent = 'Copiar';
          quickCopyBtn.classList.remove('is-copied');
        }, 1400);
      } else {
        setStatus('No se pudo copiar al portapapeles.', true);
      }
    });

    const selectGroup = () => {
      if (state.selectedGroupId === group.id) return;
      state.selectedGroupId = group.id;
      renderGroupList();
      renderPreview();
    };

    li.addEventListener('click', selectGroup);
    li.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        selectGroup();
      }
    });

    li.append(info, quickCopyBtn);
    els.groupList.appendChild(li);
  }
}

function render() {
  els.formatSelect.value = state.format;
  els.cleanTitleToggle.checked = state.cleanSiteName;
  els.includeOtherWindows.checked = state.includeOtherWindows;

  const hasOtherWindows = state.otherWindowsGroupCount > 0;
  els.otherWindowsWrap.hidden = !hasOtherWindows;

  if (state.groups.length === 0) {
    els.content.hidden = true;
    els.emptyState.hidden = false;

    if (hasOtherWindows && !state.includeOtherWindows) {
      els.showOtherWindowsBtn.hidden = false;
      els.showOtherWindowsBtn.textContent = `Ver grupos de otras ventanas (${state.otherWindowsGroupCount})`;
    } else {
      els.showOtherWindowsBtn.hidden = true;
    }
    return;
  }

  els.emptyState.hidden = true;
  els.content.hidden = false;
  renderGroupList();
  renderPreview();
}

async function loadGroups() {
  if (!chrome.tabGroups?.query) {
    setStatus('Este navegador no soporta la API de grupos de pestañas.', true);
    state.groups = [];
    state.otherWindowsGroupCount = 0;
    render();
    return;
  }

  try {
    const [tabs, tabGroups, currentWindow, activeTabs] = await Promise.all([
      chrome.tabs.query({}),
      chrome.tabGroups.query({}),
      chrome.windows.getCurrent(),
      chrome.tabs.query({ active: true, currentWindow: true }),
    ]);

    const activeTabId = activeTabs[0]?.id ?? null;
    const result = buildGroupList({
      tabs,
      tabGroups,
      currentWindowId: currentWindow?.id ?? null,
      activeTabId,
      includeOtherWindows: state.includeOtherWindows,
    });

    state.groups = result.groups;
    state.otherWindowsGroupCount = result.otherWindowsGroupCount;

    const stillExists = state.groups.some((g) => g.id === state.selectedGroupId);
    if (!stillExists) {
      const activeGroup = state.groups.find((g) => g.hasActiveTab);
      state.selectedGroupId = activeGroup?.id ?? state.groups[0]?.id ?? null;
    }

    render();
  } catch (err) {
    setStatus(`Error al leer los grupos: ${err?.message || 'desconocido'}.`, true);
  }
}

els.formatSelect.addEventListener('change', () => {
  state.format = els.formatSelect.value;
  savePrefs();
  renderPreview();
});

els.cleanTitleToggle.addEventListener('change', () => {
  state.cleanSiteName = els.cleanTitleToggle.checked;
  savePrefs();
  renderPreview();
});

els.includeOtherWindows.addEventListener('change', () => {
  state.includeOtherWindows = els.includeOtherWindows.checked;
  savePrefs();
  loadGroups();
});

els.showOtherWindowsBtn.addEventListener('click', () => {
  state.includeOtherWindows = true;
  savePrefs();
  loadGroups();
});

els.refreshBtn.addEventListener('click', () => {
  loadGroups();
});

els.previewOutput.addEventListener('input', () => {
  state.previewEdited = true;
  els.resetPreviewBtn.hidden = false;
  const hasContent = els.previewOutput.value.trim().length > 0;
  els.copyBtn.disabled = !hasContent;
  els.downloadBtn.disabled = !hasContent;
});

els.resetPreviewBtn.addEventListener('click', () => {
  renderPreview();
});

els.copyBtn.addEventListener('click', async () => {
  const text = els.previewOutput.value;
  if (!text) return;
  const ok = await copyTextToClipboard(text);
  if (ok) {
    const lineCount = text.split('\n').filter((l) => l.trim().length > 0).length;
    setStatus(`Copiado al portapapeles (${pluralize(lineCount, 'línea', 'líneas')}).`);
  } else {
    setStatus('No se pudo copiar al portapapeles.', true);
  }
});

els.downloadBtn.addEventListener('click', () => {
  const text = els.previewOutput.value;
  if (!text) return;
  const group = getSelectedGroup();
  const filename = makeDownloadFilename(group?.title);

  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);

  setStatus(`Archivo descargado: ${filename}`);
});

loadPrefs();
loadGroups();
