// DOM rendering. All text from the spreadsheet is inserted with textContent or
// attributes, never as HTML, so cell contents cannot inject markup.

import { categoryHue, polarity } from './colors.js';
import { DIMENSIONS, GROUPS, ID_COLUMN, INFO_COLUMNS, MULTI_SEPARATOR, SEPARATOR, UNDEFINED } from './taxonomy.js';
import { compareDimensions, distribution, tacticLabel } from './parse.js';

/** Create an element: h('div', { class: 'x', title: 't' }, child, 'text', ...) */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value == null || value === false) continue;
    if (key === 'style' && typeof value === 'object') {
      for (const [prop, v] of Object.entries(value)) el.style.setProperty(prop, String(v));
    } else if (key.startsWith('on') && typeof value === 'function') {
      el.addEventListener(key.slice(2), value);
    } else if (value === true) {
      el.setAttribute(key, '');
    } else {
      el.setAttribute(key, String(value));
    }
  }
  for (const child of children.flat(Infinity)) {
    if (child == null || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function snippet(text, max = 110) {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

// ---------------------------------------------------------------- problems box

const ISSUE_TITLES = {
  column: 'Missing or duplicated columns',
  separator: `Cells without the "Category${SEPARATOR}evidence" structure`,
  category: 'Unknown categories',
  empty: `Empty cells (write "${UNDEFINED}" if not classified)`,
  id: 'Rows without an ID',
  'empty-file': 'No data',
};

export function renderIssues(container, { issues, ignoredColumns, fileName, loadError }) {
  container.replaceChildren();
  if (loadError) {
    container.append(
      h('section', { class: 'issues', role: 'alert' },
        h('h2', {}, `Could not load ${fileName}`),
        h('p', {}, loadError)),
    );
    return;
  }
  if (issues.length) {
    const groups = new Map();
    for (const issue of issues) {
      if (!groups.has(issue.type)) groups.set(issue.type, []);
      groups.get(issue.type).push(issue);
    }
    const box = h('section', { class: 'issues', role: 'alert' },
      h('h2', {}, `${plural(issues.length, 'problem')} found in ${fileName}`),
      h('p', {}, 'Fix these in the spreadsheet and open it again. Affected cells are marked in the views below.'));
    for (const [type, list] of groups) {
      const items = list.map((issue) =>
        h('li', {},
          issue.row ? h('span', { class: 'issue-where' }, `Row ${issue.row}${issue.column ? `, ${issue.column}` : ''}`) : null,
          issue.value ? h('code', { class: 'issue-value', title: issue.value }, snippet(issue.value, 60)) : null,
          h('span', {}, issue.message)));
      const LIMIT = 8;
      const list1 = h('ul', {}, items.slice(0, LIMIT));
      const details = h('details', { open: groups.size === 1 || list.length <= LIMIT },
        h('summary', {}, `${ISSUE_TITLES[type] || type} (${list.length})`), list1);
      if (items.length > LIMIT) {
        const more = h('button', {
          type: 'button',
          class: 'link',
          onclick: () => { list1.append(...items.slice(LIMIT)); more.remove(); },
        }, `Show all ${items.length}`);
        details.append(more);
      }
      box.append(details);
    }
    container.append(box);
  }
  if (ignoredColumns.length) {
    container.append(h('p', { class: 'note' },
      `Columns not used by the app: ${ignoredColumns.join(', ')}. Dimension columns must be named exactly as in the classification framework reference.`));
  }
}

// ---------------------------------------------------------------- sidebar

export function renderSidebar(container, state, actions) {
  const { dataset, selected, expanded, filter } = state;
  const query = filter.trim().toLowerCase();
  const matches = (t) =>
    !query || t.id.toLowerCase().includes(query) || (t.info.Description || '').toLowerCase().includes(query) ||
    (t.info.Domain || '').toLowerCase().includes(query);

  const list = h('ul', { class: 'id-list' });
  for (const id of dataset.ids) {
    const tactics = dataset.tactics.filter((t) => t.id === id);
    const visible = tactics.filter(matches);
    if (!visible.length) continue;
    const chosen = tactics.filter((t) => selected.has(t.key)).length;
    const box = h('input', {
      type: 'checkbox',
      checked: chosen === tactics.length,
      'aria-label': `Select all uncertainty tactics of ${id}`,
      onchange: (e) => actions.toggleId(id, e.target.checked),
    });
    box.indeterminate = chosen > 0 && chosen < tactics.length;
    const isOpen = expanded.has(id) || Boolean(query);
    const item = h('li', { class: chosen ? 'id-item' : 'id-item unselected', style: { '--h': dataset.hueOf(id) } },
      h('div', { class: 'id-head' },
        h('label', { title: tactics[0].info.Domain || id },
          box,
          h('span', { class: 'swatch' }),
          h('span', { class: 'id-name' }, id),
          h('span', { class: 'count' }, tactics.length)),
        h('button', {
          type: 'button',
          class: 'expand',
          'aria-expanded': String(isOpen),
          'aria-label': `${isOpen ? 'Hide' : 'Show'} uncertainty tactics of ${id}`,
          onclick: () => actions.toggleExpanded(id),
        }, isOpen ? '▾' : '▸')));
    if (isOpen) {
      item.append(h('ul', { class: 'tactic-list' }, visible.map((t) => {
        const purpose = t.values.Purpose.defined ? t.values.Purpose.categories.join(', ') : UNDEFINED;
        return h('li', {},
          h('label', { title: t.info.Description || '' },
            h('input', {
              type: 'checkbox',
              checked: selected.has(t.key),
              onchange: (e) => actions.toggleTactic(t.key, e.target.checked),
            }),
            h('span', { class: 't-num' }, `T${t.number}`),
            h('span', { class: 't-text' },
              h('span', { class: 't-purpose' }, purpose),
              ' ',
              snippet(t.info.Description || '', 70))));
      })));
    }
    list.append(item);
  }

  // The heading, filter box and buttons are static in index.html (so typing in the
  // filter keeps focus); only the summary and the list are re-rendered.
  container.replaceChildren(
    h('p', { class: 'muted summary' }, `${selected.size} of ${plural(dataset.tactics.length, 'tactic')} selected`),
    list.childElementCount ? list : h('p', { class: 'muted' }, 'No uncertainty tactics match the filter.'),
  );
}

// ---------------------------------------------------------------- cell rendering

function chip(dimension, name) {
  return h('span', { class: 'chip', style: { '--h': categoryHue(dimension, name) } }, name);
}

function undefinedChip() {
  return h('span', { class: 'chip chip-undef', title: 'Not classified' }, UNDEFINED);
}

function meter(dimension, name) {
  const category = dimension.categories.find((c) => c.name === name);
  const level = category ? category.level : 0;
  const max = Math.max(...dimension.categories.map((c) => c.level || 0));
  const bars = [];
  for (let i = 1; i <= max; i++) bars.push(h('i', { class: i <= level ? 'on' : '' }));
  return h('span', { class: `level ${polarity(dimension)}`, 'data-level': level },
    h('span', { class: 'meter', 'aria-hidden': 'true' }, bars),
    h('span', { class: level ? 'level-label' : 'level-label muted' }, name));
}

function valueView(dimension, cell) {
  if (!cell || !cell.defined) return undefinedChip();
  if (dimension.kind === 'ordinal') return meter(dimension, cell.categories[0]);
  return h('span', { class: 'chips' }, cell.categories.map((c) => chip(dimension, c)));
}

function evidenceView(text, show) {
  if (!text) return null;
  if (!show) return h('span', { class: 'evidence-dot', title: text, 'aria-label': 'Has evidence' }, '¶');
  const p = h('p', { class: 'evidence', title: 'Click to expand or collapse' }, text);
  p.addEventListener('click', () => p.classList.toggle('open'));
  return p;
}

function cellTitle(dimension, cell) {
  if (cell.missingColumn) return `Column "${dimension.name}" is missing`;
  const parts = [];
  if (cell.issue) parts.push(`Problem: ${cell.issue.message}`);
  if (cell.evidence) parts.push(cell.evidence);
  return parts.join('\n\n') || null;
}

// ---------------------------------------------------------------- compare view

export function renderCompare(container, dataset, tactics, options) {
  const comparison = compareDimensions(tactics);
  const byId = [];
  for (const t of tactics) {
    const last = byId[byId.length - 1];
    if (last && last.id === t.id) last.tactics.push(t);
    else byId.push({ id: t.id, tactics: [t] });
  }
  const firstOfGroup = new Set(byId.map((g) => g.tactics[0].key));

  const idRow = h('tr', { class: 'id-row' },
    h('th', { class: 'corner', rowspan: 2, scope: 'col' }, 'Dimension'),
    byId.map((g) => h('th', {
      colspan: g.tactics.length,
      class: 'group-start',
      scope: 'colgroup',
      style: { '--h': dataset.hueOf(g.id) },
      title: g.tactics[0].info.Domain || null,
    }, h('span', { class: 'swatch' }), g.id)));

  const tacticRow = h('tr', { class: 'tactic-row' }, tactics.map((t) => {
    const description = t.info.Description || '';
    const notes = t.info.Notes ? `\n\nNotes: ${t.info.Notes}` : '';
    return h('th', {
      scope: 'col',
      class: firstOfGroup.has(t.key) ? 'group-start' : null,
      style: { '--h': dataset.hueOf(t.id) },
      title: `${tacticLabel(t)} (row ${t.row})\n\n${description}${notes}`,
    },
    h('div', {},
      h('span', { class: 't-num' }, `T${t.number}`),
      h('span', { class: 't-desc' }, snippet(description, 140) || '—')));
  }));

  const body = h('tbody');
  for (const group of GROUPS) {
    body.append(h('tr', { class: 'group-row' },
      h('th', { colspan: tactics.length + 1, scope: 'rowgroup' }, h('span', {}, group.name))));
    for (const { dimension, same } of comparison.filter((c) => c.dimension.group === group.id)) {
      const row = h('tr', { class: same ? 'dim-row same' : 'dim-row' },
        h('th', { scope: 'row', class: 'dim-name' },
          h('span', {}, dimension.name),
          h('span', { class: 'info', title: dimension.description, 'aria-label': dimension.description }, 'i'),
          same ? h('span', { class: 'same-badge', title: 'Identical for all selected tactics' }, '=') : null));
      for (const t of tactics) {
        const cell = t.values[dimension.name];
        const classes = ['cell'];
        if (firstOfGroup.has(t.key)) classes.push('group-start');
        if (cell.issue || cell.missingColumn) classes.push('has-issue');
        row.append(h('td', { class: classes.join(' '), title: cellTitle(dimension, cell) },
          (cell.issue || cell.missingColumn) ? h('span', { class: 'issue-flag', 'aria-label': 'Problem in this cell' }, '!') : null,
          h('div', {},
            valueView(dimension, cell),
            evidenceView(cell.evidence, options.showEvidence))));
      }
      body.append(row);
    }
  }

  container.replaceChildren(
    h('div', { class: `matrix-wrap${options.dimSame ? ' dim-same' : ''}` },
      h('table', { class: 'matrix' }, h('thead', {}, idRow, tacticRow), body)));
}

// ---------------------------------------------------------------- classification framework map

export function renderMap(container, dataset, tactics) {
  const model = distribution(tactics);
  const total = tactics.length;
  const sections = GROUPS.map((group) => h('section', { class: 'map-group' },
    h('h3', {}, group.name),
    model.filter((m) => m.dimension.group === group.id).map(({ dimension, buckets }) =>
      h('div', { class: 'map-row' },
        h('div', { class: 'map-dim' },
          h('span', {}, dimension.name),
          h('span', { class: 'info', title: dimension.description, 'aria-label': dimension.description }, 'i')),
        h('div', { class: 'map-cats' }, buckets.map((bucket) => {
          const isUndef = bucket.category === UNDEFINED;
          const category = dimension.categories.find((c) => c.name === bucket.category);
          const n = bucket.tactics.length;
          return h('div', {
            class: `map-cat${n ? '' : ' empty'}${isUndef ? ' undef' : ''}`,
            style: { '--fill': total ? (n / total).toFixed(3) : 0 },
            title: isUndef ? 'Not classified' : category.description,
          },
          h('div', { class: 'cat-head' },
            h('span', { class: 'cat-name' }, bucket.category),
            h('span', { class: 'count' }, n)),
          h('div', { class: 'markers' }, bucket.tactics.map((t) => {
            const evidence = t.values[dimension.name].evidence;
            return h('span', {
              class: 'marker',
              style: { '--h': dataset.hueOf(t.id) },
              title: `${tacticLabel(t)}${evidence ? `\n\n${evidence}` : ''}`,
            }, `T${t.number}`);
          })));
        }))))));
  const legendIds = [...new Set(tactics.map((t) => t.id))];
  container.replaceChildren(
    h('div', { class: 'legend' },
      legendIds.map((id) => h('span', { class: 'legend-item', style: { '--h': dataset.hueOf(id) } },
        h('span', { class: 'marker' }, 'T'), id))),
    ...sections);
}

// ---------------------------------------------------------------- reference

export function renderReference(container, onDownloadTemplate) {
  const columns = [ID_COLUMN, ...INFO_COLUMNS, ...DIMENSIONS.map((d) => d.name)];
  const format = h('section', { class: 'card format' },
    h('h3', {}, 'Spreadsheet format'),
    h('p', {}, 'One row per uncertainty tactic. Rows with the same ID are shown together. The first sheet of an .xlsx file is used; .csv files must be UTF-8.'),
    h('p', {}, 'Columns (dimension columns must be named exactly like this; ',
      h('code', {}, INFO_COLUMNS.join(', ')), ' are optional):'),
    h('p', { class: 'columns' }, columns.map((c) => h('code', {}, c))),
    h('p', {}, 'Each dimension cell holds the category, then ', h('code', {}, SEPARATOR), ', then the evidence:'),
    h('ul', {},
      h('li', {}, h('code', {}, `Medium${SEPARATOR}Kalman filter runs every control cycle`)),
      h('li', {}, h('code', {}, `Formal${SEPARATOR}`), ' when there is no evidence to add'),
      h('li', {}, h('code', {}, UNDEFINED), ' or ', h('code', {}, `${UNDEFINED}${SEPARATOR}reason`), ' when the dimension is not classified'),
      h('li', {}, h('code', {}, `Representation${MULTI_SEPARATOR} Analysis${SEPARATOR}…`), ' for several Purpose categories')),
    h('button', { type: 'button', onclick: onDownloadTemplate }, 'Download CSV template'));

  const groups = GROUPS.map((group) => h('section', { class: 'ref-group' },
    h('h3', {}, group.name),
    DIMENSIONS.filter((d) => d.group === group.id).map((dimension) => h('article', { class: 'card ref-dim' },
      h('h4', {}, dimension.name,
        h('span', { class: 'kind' }, dimension.kind === 'ordinal' ? 'scale' : dimension.multi ? 'several allowed' : 'one category')),
      h('p', {}, dimension.description),
      h('dl', {}, dimension.categories.map((c) => [
        h('dt', {}, dimension.kind === 'ordinal' ? meter(dimension, c.name) : chip(dimension, c.name)),
        h('dd', {}, c.description),
      ]))))));

  container.replaceChildren(format, ...groups);
}
