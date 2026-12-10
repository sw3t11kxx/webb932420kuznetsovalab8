'use strict';

/*
 * Работа с таблицей events (только SQL, без Express и без проверки данных).
 * Все функции синхронные: node:sqlite работает синхронно.
 */

const db = require('./db');

const COLUMNS = 'id, title, date_time, location, reminder_minutes';

// Список событий. from — включительно, to — не включительно (оба необязательны).
// Условия собираются из фиксированных строк, значения подставляются через ? (без SQL-инъекций).
// date_time хранится в едином ISO-формате, поэтому строки сравниваются как моменты времени.
function list(range) {
	const conditions = [];
	const params = [];

	if (range && range.from) {
		conditions.push('date_time >= ?');
		params.push(range.from);
	}
	if (range && range.to) {
		conditions.push('date_time < ?');
		params.push(range.to);
	}

	const where = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';
	return db
		.prepare('SELECT ' + COLUMNS + ' FROM events ' + where + ' ORDER BY date_time ASC, id ASC')
		.all(...params);
}

function getById(id) {
	return db.prepare('SELECT ' + COLUMNS + ' FROM events WHERE id = ?').get(id);
}

function create(data) {
	const result = db
		.prepare('INSERT INTO events (title, date_time, location, reminder_minutes) VALUES (?, ?, ?, ?)')
		.run(data.title, data.date_time, data.location, data.reminder_minutes);
	return getById(Number(result.lastInsertRowid));
}

// Вернёт обновлённое событие или undefined, если такого id нет
function update(id, data) {
	const result = db
		.prepare('UPDATE events SET title = ?, date_time = ?, location = ?, reminder_minutes = ? WHERE id = ?')
		.run(data.title, data.date_time, data.location, data.reminder_minutes, id);
	return result.changes === 0 ? undefined : getById(id);
}

function remove(id) {
	return db.prepare('DELETE FROM events WHERE id = ?').run(id).changes > 0;
}

// События, у которых напоминание уже «сработало», а само событие ещё не началось.
//   Условие:  начало - reminder_minutes  <=  сейчас  <  начало
// julianday() переводит ISO-строку в число суток, поэтому минуты переводим в сутки (/ 1440.0).
// Условие date_time > ? отсекает уже начавшиеся события. nowIso подставляется дважды.
function findDueReminders(nowIso) {
	return db
		.prepare(
			'SELECT ' + COLUMNS + ' FROM events ' +
			'WHERE date_time > ? ' +
			'AND julianday(date_time) - reminder_minutes / 1440.0 <= julianday(?) ' +
			'ORDER BY date_time ASC'
		)
		.all(nowIso, nowIso);
}

module.exports = { list, getById, create, update, remove, findDueReminders };
