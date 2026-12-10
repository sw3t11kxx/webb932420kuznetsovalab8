'use strict';

/*
 * REST-маршруты /api/events.
 *
 *   GET    /api/events              список (?from=&to= или ?range=today|week)
 *   GET    /api/events/reminders    события, для которых пора напомнить (эмуляция)
 *   GET    /api/events/:id          одно событие
 *   POST   /api/events              создать
 *   PUT    /api/events/:id          изменить (можно передать часть полей)
 *   DELETE /api/events/:id          удалить
 */

const express = require('express');
const repo = require('../eventsRepo');
const { normalizeIso, validateEvent } = require('../validation');
const { rangeFor } = require('../dateRange');

const router = express.Router();

const RANGES = ['today', 'week'];

function sendError(res, status, message, fields) {
	const body = { error: message };
	if (fields) {
		body.fields = fields;
	}
	return res.status(status).json(body);
}

// id — положительное целое, иначе считаем, что события нет
function parseId(raw) {
	return /^\d+$/.test(raw) && Number(raw) > 0 ? Number(raw) : null;
}

// Разбор параметров периода. Возвращает { range } или { error }.
function parseRangeQuery(query) {
	const hasExplicit = query.from !== undefined || query.to !== undefined;

	if (query.range !== undefined) {
		if (hasExplicit) {
			return { error: 'Используйте либо range, либо from/to.' };
		}
		if (!RANGES.includes(query.range)) {
			return { error: 'range должен быть today или week.' };
		}
		return { range: rangeFor(query.range) };
	}

	const range = {};
	for (const key of ['from', 'to']) {
		if (query[key] !== undefined) {
			const iso = normalizeIso(query[key]);
			if (iso === null) {
				return { error: 'Параметр ' + key + ' должен быть датой ISO 8601 с часовым поясом.' };
			}
			range[key] = iso;
		}
	}
	if (range.from && range.to && range.from > range.to) {
		return { error: 'from не может быть позже to.' };
	}
	return { range: range };
}

router.get('/', (req, res) => {
	const parsed = parseRangeQuery(req.query);
	if (parsed.error) {
		return sendError(res, 400, parsed.error);
	}
	const events = repo.list(parsed.range);
	res.json({ count: events.length, events: events });
});

// Должен стоять до '/:id', иначе «reminders» будет принят за id
router.get('/reminders', (req, res) => {
	const events = repo.findDueReminders(new Date().toISOString());
	res.json({ count: events.length, events: events });
});

router.get('/:id', (req, res) => {
	const id = parseId(req.params.id);
	const event = id === null ? undefined : repo.getById(id);
	if (!event) {
		return sendError(res, 404, 'Событие не найдено.');
	}
	res.json(event);
});

router.post('/', (req, res) => {
	const result = validateEvent(req.body);
	if (result.fields) {
		return sendError(res, 400, 'Проверьте введённые данные.', result.fields);
	}
	res.status(201).json(repo.create(result.value));
});

router.put('/:id', (req, res) => {
	const id = parseId(req.params.id);
	const current = id === null ? undefined : repo.getById(id);
	if (!current) {
		return sendError(res, 404, 'Событие не найдено.');
	}

	const result = validateEvent(req.body, { current: current });
	if (result.fields) {
		return sendError(res, 400, 'Проверьте введённые данные.', result.fields);
	}
	res.json(repo.update(id, result.value));
});

router.delete('/:id', (req, res) => {
	const id = parseId(req.params.id);
	if (id === null || !repo.remove(id)) {
		return sendError(res, 404, 'Событие не найдено.');
	}
	res.json({ message: 'Событие удалено.', id: id });
});

module.exports = router;
