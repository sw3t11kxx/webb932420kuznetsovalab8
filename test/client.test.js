'use strict';

// Тесты клиентских функций (даты, проверка формы, индикатор «скоро») на граничные значения.
// Модули браузера — ES modules, поэтому подключаем их через import().

const test = require('node:test');
const assert = require('node:assert');

const MINUTE = 60 * 1000;

const load = (name) => import('../public/js/' + name + '.js');

test('validateEventForm: название — пустое, 100 и 101 символ', async () => {
	const { validateEventForm } = await load('validation');
	const base = { title: 'Событие', dateTime: '2099-01-01T10:00', location: '', reminder: '15' };

	assert.ok(validateEventForm({ ...base, title: '   ' }).title);
	assert.strictEqual(validateEventForm({ ...base, title: 'a'.repeat(100) }).title, undefined);
	assert.ok(validateEventForm({ ...base, title: 'a'.repeat(101) }).title);
});

test('validateEventForm: reminder_minutes — границы 1 и 10080', async () => {
	const { validateEventForm } = await load('validation');
	const base = { title: 'Событие', dateTime: '2099-01-01T10:00', location: '', reminder: '15' };

	for (const bad of ['0', '-1', '1.5', 'abc', '', '10081']) {
		assert.ok(validateEventForm({ ...base, reminder: bad }).reminder_minutes, 'значение «' + bad + '»');
	}
	for (const good of ['1', '10080']) {
		assert.strictEqual(validateEventForm({ ...base, reminder: good }).reminder_minutes, undefined, 'значение ' + good);
	}
});

test('validateEventForm: дата — пустая, в прошлом, в будущем, без требования «будущее»', async () => {
	const { validateEventForm } = await load('validation');
	const base = { title: 'Событие', dateTime: '', location: '', reminder: '15' };

	assert.ok(validateEventForm(base).date_time);
	assert.ok(validateEventForm({ ...base, dateTime: '2000-01-01T10:00' }).date_time);
	assert.strictEqual(validateEventForm({ ...base, dateTime: '2099-01-01T10:00' }).date_time, undefined);
	assert.strictEqual(
		validateEventForm({ ...base, dateTime: '2000-01-01T10:00' }, { requireFuture: false }).date_time,
		undefined
	);
});

test('validateEventForm: место не длиннее 100 символов', async () => {
	const { validateEventForm } = await load('validation');
	const base = { title: 'Событие', dateTime: '2099-01-01T10:00', location: '', reminder: '15' };

	assert.strictEqual(validateEventForm({ ...base, location: 'a'.repeat(100) }).location, undefined);
	assert.ok(validateEventForm({ ...base, location: 'a'.repeat(101) }).location);
});

test('dates: datetime-local туда и обратно без потерь', async () => {
	const { toDatetimeLocalValue, fromDatetimeLocalValue } = await load('dates');
	const local = '2030-06-15T18:45';
	assert.strictEqual(toDatetimeLocalValue(fromDatetimeLocalValue(local)), local);
	assert.strictEqual(fromDatetimeLocalValue(''), null);
	assert.strictEqual(fromDatetimeLocalValue('не дата'), null);
});

test('dates: сутки — 24 часа, неделя — 7 суток, to не включительно', async () => {
	const { dayRange, weekRange } = await load('dates');
	const date = new Date(2030, 5, 15, 13, 30); // 15 июня 2030, 13:30 местного времени

	const day = dayRange(date);
	assert.strictEqual(new Date(day.from).getHours(), 0);
	assert.strictEqual(new Date(day.from).getMinutes(), 0);
	assert.strictEqual(new Date(day.to) - new Date(day.from), 24 * 60 * MINUTE);

	const week = weekRange(date);
	assert.strictEqual(new Date(week.to) - new Date(week.from), 7 * 24 * 60 * MINUTE);
});

test('dates: parseDateInput и toDateInputValue — обратные функции', async () => {
	const { parseDateInput, toDateInputValue } = await load('dates');
	assert.strictEqual(toDateInputValue(parseDateInput('2030-01-05')), '2030-01-05');
	assert.strictEqual(toDateInputValue(parseDateInput('2030-12-31')), '2030-12-31');
});

test('dates: minutesUntil — будущее положительное, прошлое отрицательное', async () => {
	const { minutesUntil } = await load('dates');
	const now = new Date();
	assert.strictEqual(minutesUntil(new Date(now.getTime() + 10 * MINUTE).toISOString(), now), 10);
	assert.strictEqual(minutesUntil(new Date(now.getTime() - 5 * MINUTE).toISOString(), now), -5);
});

test('getStatus: граница «скоро» — ровно 60 минут', async () => {
	const { getStatus } = await load('render');
	const now = new Date();
	const at = (minutes) => ({ date_time: new Date(now.getTime() + minutes * MINUTE).toISOString() });

	assert.strictEqual(getStatus(at(0), now), 'past');       // уже началось
	assert.strictEqual(getStatus(at(-1), now), 'past');
	assert.strictEqual(getStatus(at(1), now), 'soon');
	assert.strictEqual(getStatus(at(60), now), 'soon');      // ровно час — ещё «скоро»
	assert.strictEqual(getStatus(at(61), now), 'upcoming');
});
