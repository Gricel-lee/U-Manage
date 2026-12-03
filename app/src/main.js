import { idHue } from './colors.js';
import { ACCEPTED_EXTENSIONS, readSpreadsheet, templateCsv } from './load.js';
import { parseSheet } from './parse.js';
import { renderCompare, renderIssues, renderMap, renderReference, renderSidebar, h } from './render.js';
import { DIMENSIONS, ID_COLUMN, INFO_COLUMNS, SEPARATOR } from './taxonomy.js';

const $ = (id) => document.getElementById(id);

const FALLBACK_DATASETS = [{ file: 'tactics.xlsx', label: 'tactics.xlsx' }];

const state = {
  dataset: null, // { tactics, ids, issues, ignoredColumns, hueOf, fileName }
  selected: new Set(),
  expanded: new Set(),
  filter: '',
  view: 'compare',
  showEvidence: false,
  dimSame: false,
  hues: new Map(), // ID -> hue, for the selected IDs
};

// ---------------------------------------------------------------- loading

function buildDataset(bytes, fileName) {
  const sheet = readSpreadsheet(bytes, fileName);
  const parsed = parseSheet(sheet.rows, sheet.firstRow);
  // Colours go to the selected IDs only (see refreshHues), so the IDs being compared never share a colour.
  return { ...parsed, fileName, hueOf: (id) => state.hues.get(id) ?? 0 };
}

function refreshHues() {
  const { dataset } = state;
  const chosen = dataset ? dataset.ids.filter((id) => dataset.tactics.some((t) => t.id === id && state.selected.has(t.key))) : [];
  state.hues = new Map(chosen.map((id, i) => [id, idHue(i)]));
}

function useDataset(dataset, ids = null) {
  state.dataset = dataset;
  state.filter = '';
  $('filter').value = '';
  // Start with the requested tactics (from the link), or else those of the first ID, selected.
  // Link entries are an ID (all its tactics) or "ID:T2" (one tactic).
  const requested = (ids || []).map((entry) => {
    const m = entry.match(/^(.*):T(\d+)$/i);
    return m ? { id: m[1], number: Number(m[2]) } : { id: entry, number: null };
  });
  const matches = (t) => requested.some((r) => r.id === t.id && (r.number === null || r.number === t.number));
  let chosen = dataset.tactics.filter(matches);
  if (!chosen.length) chosen = dataset.tactics.filter((t) => t.id === dataset.ids[0]);
  state.selected = new Set(chosen.map((t) => t.key));
  state.expanded = new Set([...new Set(chosen.map((t) => t.id))].slice(0, 3));
  renderAll();
}

function showLoadError(fileName, message) {
  state.dataset = null;
  state.selected = new Set();
  renderIssues($('issues'), { issues: [], ignoredColumns: [], fileName, loadError: message });
  $('status').textContent = '';
  $('tactic-list').replaceChildren();
  $('view').replaceChildren();
}

async function loadBundled(file, ids = null) {
  try {
    const response = await fetch(`data/${encodeURIComponent(file)}`);
    if (!response.ok) throw new Error(`the server answered ${response.status} ${response.statusText}`);
    useDataset(buildDataset(await response.arrayBuffer(), file), ids);
  } catch (error) {
    const hint = location.protocol === 'file:'
      ? ' Browsers block loading files when the page is opened directly from disk: start a local web server instead (see README).'
      : '';
    showLoadError(file, `${error.message}.${hint}`);
  }
}

async function loadLocalFile(file) {
  const lower = file.name.toLowerCase();
  if (!ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    showLoadError(file.name, `Unsupported file type. Choose a ${ACCEPTED_EXTENSIONS.join(', ')} file.`);
    return;
  }
  try {
    useDataset(buildDataset(await file.arrayBuffer(), file.name));
  } catch (error) {
    showLoadError(file.name, error.message);
    return;
  }
  const select = $('dataset');
  select.querySelector('option[data-local]')?.remove();
  select.append(h('option', { value: '', 'data-local': true }, `${file.name} (opened)`));
  select.value = '';
}

async function loadManifest() {
  try {
    const response = await fetch('data/datasets.json');
    if (!response.ok) throw new Error();
    const list = await response.json();
    return Array.isArray(list) && list.length ? list : FALLBACK_DATASETS;
  } catch {
    return FALLBACK_DATASETS;
  }
}

// ---------------------------------------------------------------- rendering

function selectedTactics() {
  return state.dataset ? state.dataset.tactics.filter((t) => state.selected.has(t.key)) : [];
}

function renderAll() {
  const { dataset } = state;
  if (!dataset) return;
  renderIssues($('issues'), dataset);
  $('status').textContent =
    `${dataset.fileName}: ${dataset.tactics.length} uncertainty tactics under ${dataset.ids.length} IDs`;
  renderSidebarOnly();
  renderView();
}

function renderSidebarOnly() {
  refreshHues();
  renderSidebar($('tactic-list'), state, actions);
}

function renderView() {
  refreshHues();
  const view = $('view');
  for (const tab of document.querySelectorAll('.tabs [role="tab"]')) {
    tab.setAttribute('aria-selected', String(tab.dataset.view === state.view));
  }
  $('options').hidden = state.view !== 'compare';
  if (state.view === 'reference') {
    renderReference(view, downloadTemplate);
    return;
  }
  const tactics = selectedTactics();
  $('print-title').textContent = state.dataset
    ? `${state.dataset.fileName}: ${[...new Set(tactics.map((t) => t.id))].join(', ')}`
    : '';
  if (!tactics.length) {
    view.replaceChildren(h('p', { class: 'empty-state' },
      state.dataset ? 'Select one or more uncertainty tactics in the list to compare them.' : ''));
    return;
  }
  if (state.view === 'map') renderMap(view, state.dataset, tactics);
  else renderCompare(view, state.dataset, tactics, state);
}

const actions = {
  toggleTactic(key, on) {
    if (on) state.selected.add(key);
    else state.selected.delete(key);
    renderSidebarOnly();
    renderView();
  },
  toggleId(id, on) {
    for (const t of state.dataset.tactics) {
      if (t.id !== id) continue;
      if (on) state.selected.add(t.key);
      else state.selected.delete(t.key);
    }
    renderSidebarOnly();
    renderView();
  },
  toggleExpanded(id) {
    if (state.expanded.has(id)) state.expanded.delete(id);
    else state.expanded.add(id);
    renderSidebarOnly();
  },
  selectAll(on) {
    state.selected = new Set(on ? state.dataset.tactics.map((t) => t.key) : []);
    renderSidebarOnly();
    renderView();
  },
};

function downloadTemplate() {
  const columns = [ID_COLUMN, ...INFO_COLUMNS, ...DIMENSIONS.map((d) => d.name)];
  const example = [
    'Example-1', 'Robotics', 'Short description of the uncertainty tactic', '',
    ...DIMENSIONS.map((d) => `${d.categories[0].name}${SEPARATOR}evidence for this classification`),
  ];
  const blob = new Blob([templateCsv(columns, example)], { type: 'text/csv;charset=utf-8' });
  const link = h('a', { href: URL.createObjectURL(blob), download: 'uncertainty_tactics_template.csv' });
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(link.href);
}

// ---------------------------------------------------------------- wiring

async function init() {
  const select = $('dataset');
  const datasets = await loadManifest();
  for (const d of datasets) select.append(h('option', { value: d.file }, d.label || d.file));
  select.addEventListener('change', () => {
    if (select.value) loadBundled(select.value);
  });

  $('file').addEventListener('change', (e) => {
    const [file] = e.target.files;
    if (file) loadLocalFile(file);
    e.target.value = ''; // allow re-opening the same file after fixing it
  });

  $('filter').addEventListener('input', (e) => {
    state.filter = e.target.value;
    if (state.dataset) renderSidebarOnly();
  });
  $('select-all').addEventListener('click', () => state.dataset && actions.selectAll(true));
  $('select-none').addEventListener('click', () => state.dataset && actions.selectAll(false));

  for (const tab of document.querySelectorAll('.tabs [role="tab"]')) {
    tab.addEventListener('click', () => {
      state.view = tab.dataset.view;
      renderView();
    });
  }
  $('show-evidence').addEventListener('change', (e) => {
    state.showEvidence = e.target.checked;
    renderView();
  });
  $('dim-same').addEventListener('change', (e) => {
    state.dimSame = e.target.checked;
    renderView();
  });
  $('print').addEventListener('click', () => window.print());

  // Allow dropping a file anywhere on the page.
  document.addEventListener('dragover', (e) => e.preventDefault());
  document.addEventListener('drop', (e) => {
    e.preventDefault();
    const [file] = e.dataTransfer.files;
    if (file) loadLocalFile(file);
  });

  // Optional link parameters: ?data=<file in data/>&ids=<ID>,<ID>&view=compare|map|reference&evidence=1
  const params = new URLSearchParams(location.search);
  const requested = params.get('data');
  const file = requested && /^[\w .()-]+\.(xlsx|xls|csv)$/i.test(requested) ? requested : datasets[0].file;
  if (!datasets.some((d) => d.file === file)) select.append(h('option', { value: file }, file));
  select.value = file;
  if (['compare', 'map', 'reference'].includes(params.get('view'))) state.view = params.get('view');
  if (params.get('evidence') === '1') {
    state.showEvidence = true;
    $('show-evidence').checked = true;
  }
  const ids = params.get('ids') ? params.get('ids').split(',').map((s) => s.trim()).filter(Boolean) : null;
  await loadBundled(file, ids);
}

init();
