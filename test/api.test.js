'use strict';

// Тесты REST API событий (npm test). База — во временной памяти.
process.env.DB_FILE = ':memory:';

const test = require('node:test');
const assert = require('node:assert');
const app = require('../server');
const repo = require('../eventsRepo');

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

let server;
let base;

test.before(() => new Promise((resolve) => {
	server = app.listen(0, () => {
		base = 'http://localhost:' + server.address().port;
		resolve();
	});
}));

test.after(() => new Promise((resolve) => server.close(resolve)));

function inFuture(ms) {
	return new Date(Date.now() + ms).toISOString();
}

async function call(method, url, body) {
	const options = { method: method, headers: {} };
	if (body !== undefined) {
		options.headers['Content-Type'] = 'application/json';
		options.body = typeof body === 'string' ? body : JSON.stringify(body);
	}
	const res = await fetch(base + url, options);
	return { status: res.status, data: await res.json() };
}

function valid(overrides) {
	return Object.assign(
		{ title: 'Тест', date_time: inFuture(2 * HOUR), location: 'Дом', reminder_minutes: 15 },
		overrides
	);
}

test('POST создаёт событие (201), напоминание по умолчанию 15', async () => {
	const { status, data } = await call('POST', '/api/events', { title: 'Событие', date_time: inFuture(DAY) });
	assert.strictEqual(status, 201);
	assert.strictEqual(data.reminder_minutes, 15);
	assert.strictEqual(data.location, null);
	assert.ok(data.id > 0);
});

test('POST: reminder_minutes — граничные значения', async () => {
	for (const bad of [0, -1, 1.5, '15', null, 10081]) {
		const { status, data } = await call('POST', '/api/events', valid({ reminder_minutes: bad }));
		assert.strictEqual(status, 400, 'значение ' + JSON.stringify(bad));
		assert.ok(data.fields.reminder_minutes);
	}
	for (const good of [1, 10080]) {
		const { status } = await call('POST', '/api/events', valid({ reminder_minutes: good }));
		assert.strictEqual(status, 201, 'значение ' + good);
	}
});

test('POST: дата в прошлом → 400, ближайшее будущее → 201', async () => {
	const past = await call('POST', '/api/events', valid({ date_time: inFuture(-MINUTE) }));
	assert.strictEqual(past.status, 400);
	assert.ok(past.data.fields.date_time);

	const soon = await call('POST', '/api/events', valid({ date_time: inFuture(MINUTE) }));
	assert.strictEqual(soon.status, 201);
});

test('POST: некорректная дата → 400', async () => {
	for (const bad of ['завтра', '2030-13-40T10:00:00Z', '2030-01-15T10:00:00', '', null, 123]) {
		const { status } = await call('POST', '/api/events', valid({ date_time: bad }));
		assert.strictEqual(status, 400, 'значение ' + JSON.stringify(bad));
	}
});

test('POST: название — пустое, 100 и 101 символ', async () => {
	assert.strictEqual((await call('POST', '/api/events', valid({ title: '   ' }))).status, 400);
	assert.strictEqual((await call('POST', '/api/events', valid({ title: 'a'.repeat(100) }))).status, 201);
	assert.strictEqual((await call('POST', '/api/events', valid({ title: 'a'.repeat(101) }))).status, 400);
	assert.strictEqual((await call('POST', '/api/events', {})).status, 400);
});

test('POST с некорректным JSON → 400', async () => {
	const { status, data } = await call('POST', '/api/events', '{broken');
	assert.strictEqual(status, 400);
	assert.ok(data.error);
});

test('GET /api/events/:id: найден, не найден и неверный id → 404', async () => {
	const created = (await call('POST', '/api/events', valid())).data;
	assert.strictEqual((await call('GET', '/api/events/' + created.id)).status, 200);
	assert.strictEqual((await call('GET', '/api/events/999999')).status, 404);
	assert.strictEqual((await call('GET', '/api/events/abc')).status, 404);
	assert.strictEqual((await call('GET', '/api/events/0')).status, 404);
});

test('GET: период from/to — from включительно, to не включительно', async () => {
	const at = inFuture(40 * DAY);
	const created = (await call('POST', '/api/events', valid({ date_time: at, title: 'Граница' }))).data;

	const inclusiveFrom = await call('GET', '/api/events?from=' + encodeURIComponent(at));
	assert.ok(inclusiveFrom.data.events.some((e) => e.id === created.id));

	const exclusiveTo = await call('GET', '/api/events?to=' + encodeURIComponent(at));
	assert.ok(!exclusiveTo.data.events.some((e) => e.id === created.id));
});

test('GET: события отсортированы по дате', async () => {
	const { data } = await call('GET', '/api/events');
	const times = data.events.map((e) => e.date_time);
	assert.deepStrictEqual(times, times.slice().sort());
	assert.strictEqual(data.count, data.events.length);
});

test('GET ?range=today|week и ошибки параметров', async () => {
	assert.strictEqual((await call('GET', '/api/events?range=today')).status, 200);
	assert.strictEqual((await call('GET', '/api/events?range=week')).status, 200);
	assert.strictEqual((await call('GET', '/api/events?range=month')).status, 400);
	assert.strictEqual((await call('GET', '/api/events?range=today&from=2030-01-01T00:00:00Z')).status, 400);
	assert.strictEqual((await call('GET', '/api/events?from=вчера')).status, 400);
	assert.strictEqual((await call('GET', '/api/events?from=2030-02-01T00:00:00Z&to=2030-01-01T00:00:00Z')).status, 400);
});

test('GET /api/events/reminders: только сработавшие напоминания', async () => {
	const due = (await call('POST', '/api/events', valid({ title: 'Скоро', date_time: inFuture(10 * MINUTE), reminder_minutes: 15 }))).data;
	const later = (await call('POST', '/api/events', valid({ title: 'Позже', date_time: inFuture(5 * HOUR), reminder_minutes: 15 }))).data;
	const { status, data } = await call('GET', '/api/events/reminders');
	assert.strictEqual(status, 200);
	const ids = data.events.map((e) => e.id);
	assert.ok(ids.includes(due.id));
	assert.ok(!ids.includes(later.id));
});

test('PUT: изменение полей, часть полей, ошибки', async () => {
	const created = (await call('POST', '/api/events', valid())).data;

	const renamed = await call('PUT', '/api/events/' + created.id, { title: 'Новое название' });
	assert.strictEqual(renamed.status, 200);
	assert.strictEqual(renamed.data.title, 'Новое название');
	assert.strictEqual(renamed.data.date_time, created.date_time);

	assert.strictEqual((await call('PUT', '/api/events/' + created.id, { reminder_minutes: 0 })).status, 400);
	assert.strictEqual((await call('PUT', '/api/events/' + created.id, { date_time: inFuture(-HOUR) })).status, 400);
	assert.strictEqual((await call('PUT', '/api/events/999999', { title: 'X' })).status, 404);
});

test('PUT: прошедшее событие можно переименовать, но нельзя перенести в прошлое', async () => {
	const past = repo.create({
		title: 'Было', date_time: inFuture(-3 * HOUR), location: null, reminder_minutes: 15
	});
	const renamed = await call('PUT', '/api/events/' + past.id, { title: 'Было вчера', date_time: past.date_time });
	assert.strictEqual(renamed.status, 200);

	const moved = await call('PUT', '/api/events/' + past.id, { date_time: inFuture(-2 * HOUR) });
	assert.strictEqual(moved.status, 400);
});

test('DELETE удаляет, повторное удаление → 404', async () => {
	const created = (await call('POST', '/api/events', valid())).data;
	assert.strictEqual((await call('DELETE', '/api/events/' + created.id)).status, 200);
	assert.strictEqual((await call('GET', '/api/events/' + created.id)).status, 404);
	assert.strictEqual((await call('DELETE', '/api/events/' + created.id)).status, 404);
});

test('Неизвестный маршрут API → 404 в формате JSON', async () => {
	const { status, data } = await call('GET', '/api/unknown');
	assert.strictEqual(status, 404);
	assert.ok(data.error);
});
