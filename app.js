const STORAGE_KEY = 'bdays_items_v1';
const SORT_KEY = 'bdays_sort_v1';
const CANVAS_KEY = 'bdays_canvas_v2';

const MONTHS_NOMINATIVE = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'
];

const MONTHS_GENITIVE = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'
];

const SEASONS = [
  { key: 'winter', name: 'Зима', months: [11, 0, 1] },
  { key: 'spring', name: 'Весна', months: [2, 3, 4] },
  { key: 'summer', name: 'Лето', months: [5, 6, 7] },
  { key: 'autumn', name: 'Осень', months: [8, 9, 10] }
];

// DOM: навигация и список
const viewSwitch = document.getElementById('viewSwitch');
const canvasTabBtn = document.getElementById('canvasTabBtn');
const listView = document.getElementById('listView');
const canvasView = document.getElementById('canvasView');

const listContainer = document.getElementById('listContainer');
const emptyState = document.getElementById('emptyState');
const searchInput = document.getElementById('searchInput');
const sortTabs = document.getElementById('sortTabs');
const subFilters = document.getElementById('subFilters');
const addBtn = document.getElementById('addBtn');

// DOM: модальное окно ДР
const modal = document.getElementById('modal');
const modalBackdrop = document.getElementById('modalBackdrop');
const modalTitle = document.getElementById('modalTitle');
const bdayForm = document.getElementById('bdayForm');
const editId = document.getElementById('editId');
const nameInput = document.getElementById('nameInput');
const dayInput = document.getElementById('dayInput');
const monthInput = document.getElementById('monthInput');
const yearInput = document.getElementById('yearInput');
const noteInput = document.getElementById('noteInput');
const deleteBtn = document.getElementById('deleteBtn');
const cancelBtn = document.getElementById('cancelBtn');

// DOM: холст
const pickBdayBtn = document.getElementById('pickBdayBtn');
const linkModeBtn = document.getElementById('linkModeBtn');
const canvasHint = document.getElementById('canvasHint');
const canvasViewport = document.getElementById('canvasViewport');
const canvasSizer = document.getElementById('canvasSizer');
const canvasBoard = document.getElementById('canvasBoard');
const canvasEdges = document.getElementById('canvasEdges');
const canvasNodes = document.getElementById('canvasNodes');
const zoomOutBtn = document.getElementById('zoomOutBtn');
const zoomInBtn = document.getElementById('zoomInBtn');
const zoomResetBtn = document.getElementById('zoomResetBtn');

// DOM: выбор ДР на холст
const pickerModal = document.getElementById('pickerModal');
const pickerBackdrop = document.getElementById('pickerBackdrop');
const pickerSearch = document.getElementById('pickerSearch');
const pickerList = document.getElementById('pickerList');
const pickerCloseBtn = document.getElementById('pickerCloseBtn');

const BOARD_WIDTH = 1600;
const BOARD_HEIGHT = 1200;

let items = loadItems();
const savedSort = localStorage.getItem(SORT_KEY);
let currentSort = ['upcoming', 'month', 'season'].includes(savedSort) ? savedSort : 'upcoming';
let selectedSeason = 'all';
let selectedMonth = 'all';

let canvasData = loadCanvasData();
let canvasZoom = 1;
let linkMode = false;
let linkSourceId = null;

function loadItems() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveItems() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function loadCanvasData() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CANVAS_KEY));
    if (parsed && Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
      return parsed;
    }
  } catch {}
  return { nodes: [], edges: [] };
}

function saveCanvasData() {
  localStorage.setItem(CANVAS_KEY, JSON.stringify(canvasData));
}

function pluralize(n, forms) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1];
  return forms[2];
}

function getSeasonByMonth(month) {
  return SEASONS.find((s) => s.months.includes(month));
}

function getBirthdayStats(item) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  let next = new Date(today.getFullYear(), item.month, item.day);
  if (next < today) {
    next = new Date(today.getFullYear() + 1, item.month, item.day);
  }

  const msPerDay = 1000 * 60 * 60 * 24;
  const daysLeft = Math.round((next - today) / msPerDay);
  const turningAge = item.year ? next.getFullYear() - item.year : null;

  return { daysLeft, turningAge };
}

function matchesSearch(item, rawQuery) {
  if (!rawQuery) return true;
  const q = rawQuery.toLowerCase();

  const dd = String(item.day).padStart(2, '0');
  const mm = String(item.month + 1).padStart(2, '0');
  const year = item.year ? String(item.year) : '';
  const season = getSeasonByMonth(item.month).name.toLowerCase();

  const searchable = [
    item.name.toLowerCase(),
    (item.note || '').toLowerCase(),
    `${item.day} ${MONTHS_GENITIVE[item.month]}`,
    `${dd} ${MONTHS_GENITIVE[item.month]}`,
    MONTHS_NOMINATIVE[item.month].toLowerCase(),
    `${dd}.${mm}`,
    `${item.day}.${item.month + 1}`,
    `${dd}/${mm}`,
    `${dd}-${mm}`,
    year ? `${dd}.${mm}.${year}` : '',
    year,
    season
  ].join(' ');

  return searchable.includes(q);
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function createCardElement(item) {
  const season = getSeasonByMonth(item.month);
  const card = document.createElement('article');
  card.className = `card season-${season.key}` + (item.daysLeft === 0 ? ' is-today' : '');
  card.dataset.id = item.id;
  card.draggable = true;

  let badgeText = '';
  let badgeClass = 'badge';
  if (item.daysLeft === 0) {
    badgeText = 'Сегодня 🎉';
    badgeClass += ' today';
  } else if (item.daysLeft === 1) {
    badgeText = 'Завтра';
    badgeClass += ' soon';
  } else {
    badgeText = `через ${item.daysLeft} ${pluralize(item.daysLeft, ['день', 'дня', 'дней'])}`;
    if (item.daysLeft <= 7) badgeClass += ' soon';
  }

  const dateStr = `${item.day} ${MONTHS_GENITIVE[item.month]}${item.year ? ` ${item.year}` : ''}`;
  const ageVerb = item.daysLeft === 0 ? 'исполнилось' : 'исполнится';
  const ageStr = item.turningAge !== null && item.turningAge > 0
    ? ` • ${ageVerb} ${item.turningAge} ${pluralize(item.turningAge, ['год', 'года', 'лет'])}`
    : '';

  card.innerHTML = `
    <div class="card-main">
      <div class="card-name">${escapeHtml(item.name)}</div>
      <div class="card-meta">${dateStr}${ageStr}</div>
      ${item.note ? `<div class="card-note">${escapeHtml(item.note)}</div>` : ''}
    </div>
    <div class="${badgeClass}">${badgeText}</div>
  `;

  card.addEventListener('click', () => openModal(item));

  card.addEventListener('dragstart', (e) => {
    e.dataTransfer.setData('text/plain', item.id);
    e.dataTransfer.effectAllowed = 'copy';
    card.classList.add('dragging');
  });

  card.addEventListener('dragend', () => {
    card.classList.remove('dragging');
    canvasTabBtn.classList.remove('drop-target');
  });

  return card;
}

// Зона сброса на кнопке вкладки «Холст»
canvasTabBtn.addEventListener('dragover', (e) => {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'copy';
  canvasTabBtn.classList.add('drop-target');
});

canvasTabBtn.addEventListener('dragleave', () => {
  canvasTabBtn.classList.remove('drop-target');
});

canvasTabBtn.addEventListener('drop', (e) => {
  e.preventDefault();
  canvasTabBtn.classList.remove('drop-target');
  const bdayId = e.dataTransfer.getData('text/plain');
  if (!bdayId) return;

  addBirthdayToCanvas(bdayId);
  switchView('canvas');
});

function appendGroupHeader(text) {
  const heading = document.createElement('div');
  heading.className = 'group-title';
  heading.textContent = text;
  listContainer.appendChild(heading);
}

function updateSortTabsUI() {
  sortTabs.querySelectorAll('.sort-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.sort === currentSort);
  });
}

function renderSubFilters() {
  subFilters.innerHTML = '';

  if (currentSort === 'season') {
    subFilters.classList.remove('hidden');
    const options = [
      { value: 'all', label: 'Все' },
      ...SEASONS.map((s) => ({ value: s.key, label: s.name }))
    ];

    options.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sub-filter-btn' + (selectedSeason === opt.value ? ' active' : '');
      btn.dataset.value = opt.value;
      btn.textContent = opt.label;
      subFilters.appendChild(btn);
    });
    return;
  }

  if (currentSort === 'month') {
    subFilters.classList.remove('hidden');
    const options = [
      { value: 'all', label: 'Все' },
      ...MONTHS_NOMINATIVE.map((name, idx) => ({ value: String(idx), label: name }))
    ];

    options.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sub-filter-btn' + (selectedMonth === opt.value ? ' active' : '');
      btn.dataset.value = opt.value;
      btn.textContent = opt.label;
      subFilters.appendChild(btn);
    });
    return;
  }

  subFilters.classList.add('hidden');
}

function render() {
  updateSortTabsUI();
  renderSubFilters();

  const query = searchInput.value.trim();

  const prepared = items
    .map((item) => ({ ...item, ...getBirthdayStats(item) }))
    .filter((item) => matchesSearch(item, query));

  listContainer.innerHTML = '';

  if (prepared.length === 0) {
    emptyState.classList.remove('hidden');
    return;
  }

  emptyState.classList.add('hidden');

  if (currentSort === 'upcoming') {
    prepared
      .sort((a, b) => a.daysLeft - b.daysLeft || a.name.localeCompare(b.name, 'ru'))
      .forEach((item) => listContainer.appendChild(createCardElement(item)));
    return;
  }

  if (currentSort === 'month') {
    const monthsToShow = selectedMonth === 'all'
      ? Array.from({ length: 12 }, (_, i) => i)
      : [Number(selectedMonth)];

    let renderedCount = 0;

    monthsToShow.forEach((m) => {
      const group = prepared
        .filter((item) => item.month === m)
        .sort((a, b) => a.day - b.day || a.name.localeCompare(b.name, 'ru'));

      if (group.length > 0) {
        renderedCount += group.length;
        if (selectedMonth === 'all') appendGroupHeader(MONTHS_NOMINATIVE[m]);
        group.forEach((item) => listContainer.appendChild(createCardElement(item)));
      }
    });

    if (renderedCount === 0) emptyState.classList.remove('hidden');
    return;
  }

  if (currentSort === 'season') {
    const seasonsToShow = selectedSeason === 'all'
      ? SEASONS
      : SEASONS.filter((s) => s.key === selectedSeason);

    let renderedCount = 0;

    seasonsToShow.forEach((season) => {
      const group = prepared
        .filter((item) => season.months.includes(item.month))
        .sort((a, b) => {
          const idxA = season.months.indexOf(a.month);
          const idxB = season.months.indexOf(b.month);
          return idxA - idxB || a.day - b.day || a.name.localeCompare(b.name, 'ru');
        });

      if (group.length > 0) {
        renderedCount += group.length;
        if (selectedSeason === 'all') appendGroupHeader(season.name);
        group.forEach((item) => listContainer.appendChild(createCardElement(item)));
      }
    });

    if (renderedCount === 0) emptyState.classList.remove('hidden');
  }
}

// Модальное окно ДР
function openModal(item = null) {
  bdayForm.reset();

  if (item) {
    modalTitle.textContent = 'Редактировать';
    editId.value = item.id;
    nameInput.value = item.name;
    dayInput.value = item.day;
    monthInput.value = item.month;
    yearInput.value = item.year || '';
    noteInput.value = item.note || '';
    deleteBtn.classList.remove('hidden');
  } else {
    modalTitle.textContent = 'Новый день рождения';
    editId.value = '';
    monthInput.value = new Date().getMonth();
    deleteBtn.classList.add('hidden');
  }

  modal.classList.remove('hidden');
  nameInput.focus();
}

function closeModal() {
  modal.classList.add('hidden');
}

bdayForm.addEventListener('submit', (e) => {
  e.preventDefault();

  const name = nameInput.value.trim();
  const day = parseInt(dayInput.value, 10);
  const month = parseInt(monthInput.value, 10);
  const yearVal = yearInput.value.trim();
  const year = yearVal ? parseInt(yearVal, 10) : null;
  const note = noteInput.value.trim();

  if (!name || isNaN(day) || day < 1 || day > 31) return;

  const id = editId.value;
  if (id) {
    items = items.map((item) =>
      item.id === id ? { id, name, day, month, year, note } : item
    );
  } else {
    items.push({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name,
      day,
      month,
      year,
      note
    });
  }

  saveItems();
  closeModal();
  render();
  if (!canvasView.classList.contains('hidden')) renderCanvas();
});

deleteBtn.addEventListener('click', () => {
  const id = editId.value;
  if (!id) return;
  items = items.filter((item) => item.id !== id);
  canvasData.nodes = canvasData.nodes.filter((n) => n.bdayId !== id);
  canvasData.edges = canvasData.edges.filter((e) => e.from !== id && e.to !== id);
  saveItems();
  saveCanvasData();
  closeModal();
  render();
});

sortTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('.sort-tab');
  if (!btn) return;
  currentSort = btn.dataset.sort;
  localStorage.setItem(SORT_KEY, currentSort);
  render();
});

subFilters.addEventListener('click', (e) => {
  const btn = e.target.closest('.sub-filter-btn');
  if (!btn) return;

  if (currentSort === 'season') {
    selectedSeason = btn.dataset.value;
  } else if (currentSort === 'month') {
    selectedMonth = btn.dataset.value;
  }
  render();
});

addBtn.addEventListener('click', () => openModal());
cancelBtn.addEventListener('click', closeModal);
modalBackdrop.addEventListener('click', closeModal);
searchInput.addEventListener('input', render);

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!modal.classList.contains('hidden')) closeModal();
    if (!pickerModal.classList.contains('hidden')) closePickerModal();
  }
});

// Переключение разделов
function switchView(view) {
  viewSwitch.querySelectorAll('.view-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.view === view);
  });

  const isCanvas = view === 'canvas';
  listView.classList.toggle('hidden', isCanvas);
  canvasView.classList.toggle('hidden', !isCanvas);
  addBtn.classList.toggle('hidden', isCanvas);

  if (isCanvas) {
    renderCanvas();
  }
}

viewSwitch.addEventListener('click', (e) => {
  const btn = e.target.closest('.view-btn');
  if (!btn) return;
  switchView(btn.dataset.view);
});

// ==========================================
// Холст дней рождения, масштаб и связи
// ==========================================
function applyCanvasZoom(newZoom) {
  canvasZoom = Math.min(2, Math.max(0.4, Math.round(newZoom * 100) / 100));
  canvasBoard.style.transform = `scale(${canvasZoom})`;
  canvasSizer.style.width = `${BOARD_WIDTH * canvasZoom}px`;
  canvasSizer.style.height = `${BOARD_HEIGHT * canvasZoom}px`;
  zoomResetBtn.textContent = `${Math.round(canvasZoom * 100)}%`;
}

zoomInBtn.addEventListener('click', () => applyCanvasZoom(canvasZoom + 0.15));
zoomOutBtn.addEventListener('click', () => applyCanvasZoom(canvasZoom - 0.15));
zoomResetBtn.addEventListener('click', () => applyCanvasZoom(1));

canvasViewport.addEventListener('wheel', (e) => {
  if (!e.ctrlKey && !e.metaKey) return;
  e.preventDefault();
  const delta = e.deltaY < 0 ? 0.1 : -0.1;
  applyCanvasZoom(canvasZoom + delta);
}, { passive: false });

function addBirthdayToCanvas(bdayId) {
  const exists = canvasData.nodes.some((n) => n.bdayId === bdayId);
  if (exists) return;

  const offset = (canvasData.nodes.length % 6) * 26;
  const x = Math.round(canvasViewport.scrollLeft / canvasZoom + 40 + offset);
  const y = Math.round(canvasViewport.scrollTop / canvasZoom + 40 + offset);

  canvasData.nodes.push({ bdayId, x, y });
  saveCanvasData();
  renderCanvas();
}

// Модальное окно выбора ДР для холста
function openPickerModal() {
  pickerSearch.value = '';
  renderPickerList();
  pickerModal.classList.remove('hidden');
  pickerSearch.focus();
}

function closePickerModal() {
  pickerModal.classList.add('hidden');
}

function renderPickerList() {
  const q = pickerSearch.value.trim();
  const onCanvasIds = new Set(canvasData.nodes.map((n) => n.bdayId));

  const available = items
    .filter((item) => !onCanvasIds.has(item.id) && matchesSearch(item, q))
    .sort((a, b) => a.name.localeCompare(b.name, 'ru'));

  pickerList.innerHTML = '';

  if (available.length === 0) {
    pickerList.innerHTML = '<div class="picker-empty">Нет доступных дней рождения</div>';
    return;
  }

  available.forEach((item) => {
    const season = getSeasonByMonth(item.month);
    const dateStr = `${item.day} ${MONTHS_GENITIVE[item.month]}${item.year ? ` ${item.year}` : ''}`;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `picker-item season-${season.key}`;
    btn.innerHTML = `
      <span class="picker-item-name">${escapeHtml(item.name)}</span>
      <span class="picker-item-date">${dateStr}</span>
    `;

    btn.addEventListener('click', () => {
      addBirthdayToCanvas(item.id);
      closePickerModal();
    });

    pickerList.appendChild(btn);
  });
}

pickBdayBtn.addEventListener('click', openPickerModal);
pickerCloseBtn.addEventListener('click', closePickerModal);
pickerBackdrop.addEventListener('click', closePickerModal);
pickerSearch.addEventListener('input', renderPickerList);

linkModeBtn.addEventListener('click', () => {
  linkMode = !linkMode;
  linkSourceId = null;
  linkModeBtn.classList.toggle('active', linkMode);
  canvasHint.textContent = linkMode
    ? 'Нажмите на 1-ю, затем на 2-ю карточку'
    : 'Перетаскивайте ДР на вкладку «Холст»';
  renderCanvas();
});

function toggleEdge(fromId, toId) {
  const existingIdx = canvasData.edges.findIndex(
    (e) =>
      (e.from === fromId && e.to === toId) ||
      (e.from === toId && e.to === fromId)
  );

  if (existingIdx !== -1) {
    canvasData.edges.splice(existingIdx, 1);
  } else {
    canvasData.edges.push({
      id: 'e_' + Date.now().toString(36),
      from: fromId,
      to: toId
    });
  }
  saveCanvasData();
}

function renderEdges() {
  canvasEdges.innerHTML = '';

  canvasData.edges.forEach((edge) => {
    const fromEl = canvasNodes.querySelector(`[data-bday-id="${edge.from}"]`);
    const toEl = canvasNodes.querySelector(`[data-bday-id="${edge.to}"]`);
    if (!fromEl || !toEl) return;

    const x1 = fromEl.offsetLeft + fromEl.offsetWidth / 2;
    const y1 = fromEl.offsetTop + fromEl.offsetHeight / 2;
    const x2 = toEl.offsetLeft + toEl.offsetWidth / 2;
    const y2 = toEl.offsetTop + toEl.offsetHeight / 2;

    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', x1);
    line.setAttribute('y1', y1);
    line.setAttribute('x2', x2);
    line.setAttribute('y2', y2);
    line.setAttribute('class', 'canvas-edge');

    line.addEventListener('click', () => {
      canvasData.edges = canvasData.edges.filter((e) => e.id !== edge.id);
      saveCanvasData();
      renderEdges();
    });

    canvasEdges.appendChild(line);
  });
}

function renderCanvas() {
  canvasNodes.innerHTML = '';

  const itemMap = new Map(items.map((i) => [i.id, i]));
  canvasData.nodes = canvasData.nodes.filter((n) => itemMap.has(n.bdayId));

  canvasData.nodes.forEach((node) => {
    const item = itemMap.get(node.bdayId);
    const season = getSeasonByMonth(item.month);
    const dateStr = `${item.day} ${MONTHS_GENITIVE[item.month]}${item.year ? ` ${item.year}` : ''}`;

    const el = document.createElement('div');
    el.className = `canvas-node season-${season.key}` + (linkSourceId === node.bdayId ? ' link-selected' : '');
    el.dataset.bdayId = node.bdayId;
    el.style.left = `${node.x}px`;
    el.style.top = `${node.y}px`;

    el.innerHTML = `
      <div class="node-header">
        <span class="node-date">${dateStr}</span>
        <button type="button" class="node-delete" aria-label="Убрать с холста">×</button>
      </div>
      <div class="node-body">
        <div class="node-name">${escapeHtml(item.name)}</div>
        ${item.note ? `<div class="node-note">${escapeHtml(item.note)}</div>` : ''}
      </div>
    `;

    const delBtn = el.querySelector('.node-delete');

    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      canvasData.nodes = canvasData.nodes.filter((n) => n.bdayId !== node.bdayId);
      canvasData.edges = canvasData.edges.filter(
        (edge) => edge.from !== node.bdayId && edge.to !== node.bdayId
      );
      if (linkSourceId === node.bdayId) linkSourceId = null;
      saveCanvasData();
      renderCanvas();
    });

    el.addEventListener('click', () => {
      if (!linkMode) return;

      if (!linkSourceId) {
        linkSourceId = node.bdayId;
        canvasHint.textContent = 'Выберите вторую карточку';
        renderCanvas();
      } else if (linkSourceId === node.bdayId) {
        linkSourceId = null;
        canvasHint.textContent = 'Нажмите на 1-ю, затем на 2-ю карточку';
        renderCanvas();
      } else {
        toggleEdge(linkSourceId, node.bdayId);
        linkSourceId = null;
        canvasHint.textContent = 'Связь обновлена';
        renderCanvas();
      }
    });

    el.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.node-delete') || linkMode) return;

      el.setPointerCapture(e.pointerId);
      const startX = e.clientX;
      const startY = e.clientY;
      const origX = node.x;
      const origY = node.y;

      const onMove = (ev) => {
        node.x = Math.max(0, origX + (ev.clientX - startX) / canvasZoom);
        node.y = Math.max(0, origY + (ev.clientY - startY) / canvasZoom);
        el.style.left = `${node.x}px`;
        el.style.top = `${node.y}px`;
        renderEdges();
      };

      const onUp = () => {
        el.removeEventListener('pointermove', onMove);
        el.removeEventListener('pointerup', onUp);
        el.removeEventListener('pointercancel', onUp);
        saveCanvasData();
      };

      el.addEventListener('pointermove', onMove);
      el.addEventListener('pointerup', onUp);
      el.addEventListener('pointercancel', onUp);
    });

    canvasNodes.appendChild(el);
  });

  renderEdges();
}

// Регистрация Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service_workers.js').catch(() => {});
  });
}

render();