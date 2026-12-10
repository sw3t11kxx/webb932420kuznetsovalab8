'use strict';

/*
 * Подключение к SQLite и создание таблицы events.
 * Используется встроенный в Node.js модуль node:sqlite (Node 22.13 и новее).
 */

const fs = require('fs');
const path = require('path');

let DatabaseSync;
try {
	({ DatabaseSync } = require('node:sqlite'));
} catch (error) {
	console.error(
		'Не найден модуль node:sqlite. Нужен Node.js версии 22.13 или новее, ' +
		'у вас: ' + process.version + '. Скачайте LTS-версию на nodejs.org.'
	);
	process.exit(1);
}

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// Файл базы создаётся автоматически в папке data (для тестов можно задать :memory:)
let dbFile = process.env.DB_FILE;
if (!dbFile) {
	const dataDir = path.join(__dirname, 'data');
	fs.mkdirSync(dataDir, { recursive: true });
	dbFile = path.join(dataDir, 'events.db');
}

const db = new DatabaseSync(dbFile);
db.exec(fs.readFileSync(path.join(__dirname, 'sql', 'schema.sql'), 'utf8'));

// Примеры событий относительно текущего момента (добавляются в пустую базу).
// Первое событие близко по времени, чтобы сразу было видно «Скоро» и напоминание.
function seedIfEmpty() {
	const row = db.prepare('SELECT COUNT(*) AS count FROM events').get();
	if (row.count > 0) {
		return;
	}

	const samples = [
		['Наблюдение Сатурна в телескоп', 20 * MINUTE, 'Площадка за городом', 30],
		['Лекция «Тёмная материя»', 3 * HOUR, 'Онлайн', 60],
		['Съёмка Млечного Пути', 1 * DAY + 2 * HOUR, 'Дача', 120],
		['Встреча астрономического клуба', 2 * DAY, 'Планетарий', 30],
		['Пик метеорного потока', 4 * DAY + 5 * HOUR, 'Поле у леса', 60],
		['Конференция по астрофизике', 10 * DAY, 'Москва', 1440]
	];

	const insert = db.prepare(
		'INSERT INTO events (title, date_time, location, reminder_minutes) VALUES (?, ?, ?, ?)'
	);
	const now = Date.now();
	for (const [title, offset, location, reminder] of samples) {
		// Округляем до целой минуты, как значения из поля datetime-local
		const start = Math.floor((now + offset) / MINUTE) * MINUTE;
		insert.run(title, new Date(start).toISOString(), location, reminder);
	}
}

seedIfEmpty();

module.exports = db;
