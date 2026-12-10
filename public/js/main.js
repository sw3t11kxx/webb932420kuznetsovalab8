// Точка входа: состояние приложения, переключение видов и фильтров, связь частей между собой.

import { byId } from './dom.js';
import { FILTERS, REFRESH_MS, VIEWS, STATUSES } from './config.js';
import { createEvent, deleteEvent, listEvents, updateEvent } from './api.js';
import { addDays, dayRange, formatDay, parseDateInput, toDateInputValue, weekRange } from './dates.js';
import { confirmDialog, createEventDialog } from './dialogs.js';
import { getStatus, renderEvents } from './render.js';
import { checkReminders } from './reminders.js';
import { showToast } from './toast.js';
import { initTheme } from './theme.js';
import { registerServiceWorker } from './pwa.js';

const state = {
	view: VIEWS.LIST,
	filter: FILTERS.ALL,
	date: toDateInputValue(new Date()), // выбранный день (для вида «День» и фильтра по дате)
	events: [],
	failed: false // не удалось загрузить список
};

function init() {
	const els = {
		tabs: Array.from(document.querySelectorAll('[role="tab"]')),
		filterButtons: Array.from(document.querySelectorAll('[data-filter]')),
		filters: byId('filters'),
		dayNav: byId('day-nav'),
		dateInput: byId('date-input'),
		panel: byId('calendar-panel'),
		panelTitle: byId('panel-title'),
		summary: byId('summary'),
		errorBanner: byId('error-banner'),
		list: byId('events-container'),
		empty: byId('empty-message')
	};

	// ----- Что показывать сейчас -----

	// Период для запроса к API (пустой объект — все события)
	function currentRange() {
		if (state.view === VIEWS.DAY || state.filter === FILTERS.DATE) {
			return dayRange(parseDateInput(state.date));
		}
		if (state.filter === FILTERS.TODAY) {
			return dayRange(new Date());
		}
		if (state.filter === FILTERS.WEEK) {
			return weekRange(new Date());
		}
		return {};
	}

	function panelTitleText() {
		if (state.view === VIEWS.DAY || state.filter === FILTERS.DATE) {
			return 'События: ' + formatDay(parseDateInput(state.date));
		}
		const titles = {
			[FILTERS.TODAY]: 'События на сегодня',
			[FILTERS.WEEK]: 'События на ближайшие 7 дней',
			[FILTERS.ALL]: 'Все события'
		};
		return titles[state.filter];
	}

	// ----- Отрисовка -----

	function render() {
		const now = new Date();

		for (const tab of els.tabs) {
			const selected = tab.dataset.view === state.view;
			tab.setAttribute('aria-selected', String(selected));
			tab.tabIndex = selected ? 0 : -1;
			if (selected) {
				els.panel.setAttribute('aria-labelledby', tab.id);
			}
		}

		els.filters.hidden = state.view !== VIEWS.LIST;
		els.dayNav.hidden = state.view !== VIEWS.DAY;
		for (const button of els.filterButtons) {
			const pressed = state.view === VIEWS.LIST && state.filter === button.dataset.filter;
			button.setAttribute('aria-pressed', String(pressed));
		}

		els.dateInput.value = state.date;
		els.panelTitle.textContent = panelTitleText();

		renderEvents(els.list, state.events, now, { onEdit: editEvent, onDelete: removeEvent });

		if (state.failed) {
			els.summary.textContent = 'Список недоступен.';
		} else {
			const soon = state.events.filter((event) => getStatus(event, now) === STATUSES.SOON).length;
			els.summary.textContent = 'Событий: ' + state.events.length + (soon > 0 ? ', скоро: ' + soon : '') + '.';
		}
		els.empty.hidden = state.failed || state.events.length > 0;
	}

	// ----- Загрузка данных -----

	let lastRequest = 0; // номер последнего запроса: ответы на устаревшие запросы игнорируем

	async function load() {
		const requestId = ++lastRequest;
		els.errorBanner.hidden = true;
		els.summary.textContent = 'Загрузка…';

		try {
			const { events } = await listEvents(currentRange());
			if (requestId !== lastRequest) { return; }
			state.events = events;
			state.failed = false;
		} catch (error) {
			if (requestId !== lastRequest) { return; }
			console.error(error);
			state.events = [];
			state.failed = true;
			els.errorBanner.textContent = error.message;
			els.errorBanner.hidden = false;
		}
		render();
	}

	// ----- Действия -----

	const eventDialog = createEventDialog(async (payload, editing) => {
		if (editing) {
			await updateEvent(editing.id, payload);
		} else {
			await createEvent(payload);
		}
		showToast(editing ? 'Изменения сохранены.' : 'Событие добавлено.');
		await load();
		checkReminders();
	});

	function editEvent(event) {
		eventDialog.open(event);
	}

	async function removeEvent(event) {
		const confirmed = await confirmDialog('Удалить событие «' + event.title + '»?');
		if (!confirmed) { return; }

		try {
			await deleteEvent(event.id);
			showToast('Событие удалено.');
		} catch (error) {
			showToast(error.message, 'error');
		}
		await load(); // обновляем список в любом случае (при 404 событие уже удалено)
	}

	function setView(view) {
		state.view = view;
		load();
	}

	// ----- Обработчики -----

	byId('add-btn').addEventListener('click', () => eventDialog.open());

	// Вкладки: щелчок и стрелки на клавиатуре
	els.tabs.forEach((tab, index) => {
		tab.addEventListener('click', () => setView(tab.dataset.view));
		tab.addEventListener('keydown', (keyEvent) => {
			const last = els.tabs.length - 1;
			const moves = {
				ArrowRight: index === last ? 0 : index + 1,
				ArrowLeft: index === 0 ? last : index - 1,
				Home: 0,
				End: last
			};
			if (keyEvent.key in moves) {
				keyEvent.preventDefault();
				const target = els.tabs[moves[keyEvent.key]];
				target.focus();
				setView(target.dataset.view);
			}
		});
	});

	els.filterButtons.forEach((button) => {
		button.addEventListener('click', () => {
			state.filter = button.dataset.filter;
			load();
		});
	});

	els.dateInput.addEventListener('change', () => {
		if (!els.dateInput.value) { return; }
		state.date = els.dateInput.value;
		if (state.view === VIEWS.LIST) {
			state.filter = FILTERS.DATE;
		}
		load();
	});

	function shiftDay(days) {
		state.date = toDateInputValue(addDays(parseDateInput(state.date), days));
		load();
	}
	byId('prev-day').addEventListener('click', () => shiftDay(-1));
	byId('next-day').addEventListener('click', () => shiftDay(1));
	byId('today-btn').addEventListener('click', () => {
		state.date = toDateInputValue(new Date());
		load();
	});

	initTheme(byId('theme-toggle'));

	// Раз в REFRESH_MS обновляем индикаторы «Скоро» / «Прошло» и проверяем напоминания
	setInterval(() => {
		render();
		checkReminders();
	}, REFRESH_MS);
	document.addEventListener('visibilitychange', () => {
		if (!document.hidden) {
			render();
			checkReminders();
		}
	});

	load().then(checkReminders);
}

try {
	init();
	registerServiceWorker();
} catch (error) {
	// Не нашли нужный элемент страницы — приложение не запускаем
	console.error(error.message);
}
