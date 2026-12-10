'use strict';

/*
 * Границы периодов «сегодня» и «неделя» по ЛОКАЛЬНОМУ времени сервера.
 * Неделя — 7 суток начиная с начала сегодняшнего дня.
 * Возвращает { from, to } в ISO (UTC): from включительно, to не включительно.
 */

const WEEK_DAYS = 7;

function rangeFor(name, now) {
	const start = new Date(now || Date.now());
	start.setHours(0, 0, 0, 0);

	const end = new Date(start);
	end.setDate(end.getDate() + (name === 'today' ? 1 : WEEK_DAYS));

	return { from: start.toISOString(), to: end.toISOString() };
}

module.exports = { rangeFor };
