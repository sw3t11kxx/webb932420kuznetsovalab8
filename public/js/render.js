// Отрисовка списка событий. Все тексты вставляются безопасно (см. dom.js).

import { h } from './dom.js';
import { SOON_MINUTES, STATUSES } from './config.js';
import { dayKey, formatDay, formatTime, minutesUntil, parseDateInput } from './dates.js';

const MS_IN_MINUTE = 60 * 1000;

// past — уже началось, soon — до начала не больше SOON_MINUTES, upcoming — всё остальное
export function getStatus(event, now = new Date()) {
	const diff = new Date(event.date_time).getTime() - now.getTime();
	if (diff <= 0) {
		return STATUSES.PAST;
	}
	return diff <= SOON_MINUTES * MS_IN_MINUTE ? STATUSES.SOON : STATUSES.UPCOMING;
}

function createBadge(event, status, now) {
	if (status === STATUSES.PAST) {
		return h('span', { class: 'badge badge--past', text: 'Прошло' });
	}
	if (status === STATUSES.SOON) {
		const minutes = Math.max(minutesUntil(event.date_time, now), 1);
		return h('span', { class: 'badge badge--soon', text: 'Скоро · через ' + minutes + ' мин' });
	}
	return null;
}

function createCard(event, now, handlers) {
	const status = getStatus(event, now);
	const titleId = 'event-heading-' + event.id;

	return h('li', { class: 'event event--' + status },
		h('article', { class: 'event__inner', 'aria-labelledby': titleId },
			h('p', { class: 'event__time' },
				h('time', { datetime: event.date_time, text: formatTime(event.date_time) })
			),
			h('div', { class: 'event__body' },
				h('h4', { id: titleId, class: 'event__title', text: event.title }),
				createBadge(event, status, now),
				event.location ? h('p', { class: 'event__meta', text: 'Место: ' + event.location }) : null,
				h('p', { class: 'event__meta', text: 'Напоминание за ' + event.reminder_minutes + ' мин' })
			),
			h('div', { class: 'event__actions' },
				h('button', {
					type: 'button',
					class: 'btn btn--small btn--secondary',
					'aria-label': 'Изменить событие «' + event.title + '»',
					text: 'Изменить',
					onClick: () => handlers.onEdit(event)
				}),
				h('button', {
					type: 'button',
					class: 'btn btn--small btn--secondary',
					'aria-label': 'Удалить событие «' + event.title + '»',
					text: 'Удалить',
					onClick: () => handlers.onDelete(event)
				})
			)
		)
	);
}

// События приходят отсортированными по дате; группируем их по дням
function groupByDay(events) {
	const groups = new Map();
	for (const event of events) {
		const key = dayKey(event.date_time);
		if (!groups.has(key)) {
			groups.set(key, []);
		}
		groups.get(key).push(event);
	}
	return groups;
}

export function renderEvents(container, events, now, handlers) {
	const fragment = document.createDocumentFragment();

	for (const [key, items] of groupByDay(events)) {
		const headingId = 'day-' + key;
		fragment.append(
			h('section', { class: 'day-group', 'aria-labelledby': headingId },
				h('h3', { id: headingId, class: 'day-group__title', text: formatDay(parseDateInput(key)) }),
				h('ul', { class: 'events' }, items.map((event) => createCard(event, now, handlers)))
			)
		);
	}

	container.replaceChildren(fragment);
}
