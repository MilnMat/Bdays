const STORAGE_KEY = 'bdays_items_v1';
const SORT_KEY = 'bdays_sort_v1';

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

// DOM: список и шапка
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

let items = loadItems();
const savedSort = localStorage.getItem(SORT_KEY);
let currentSort = ['upcoming', 'month', 'season'].includes(savedSort) ? savedSort : 'upcoming';
let selectedSeason = 'all';
let selectedMonth = 'all';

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
  return card;
}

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
});

deleteBtn.addEventListener('click', () => {
  const id = editId.value;
  if (!id) return;
  items = items.filter((item) => item.id !== id);
  saveItems();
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
  if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
    closeModal();
  }
});

// Регистрация Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service_workers.js').catch(() => {});
  });
}

render();