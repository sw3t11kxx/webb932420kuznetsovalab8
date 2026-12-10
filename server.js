'use strict';

/*
 * ЛР №8. Итоговый мини-проект: календарь событий с напоминаниями (вариант 18).
 * Express раздаёт статику из public и REST API /api/events (данные в SQLite).
 */

const express = require('express');
const path = require('path');
const eventsRouter = require('./routes/events');

const app = express();
const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

app.use(express.json());

// Логирование каждого запроса в консоль
app.use((req, res, next) => {
	console.log('[' + new Date().toISOString() + '] ' + req.method + ' ' + req.originalUrl);
	next();
});

app.use('/api/events', eventsRouter);

// Статика: index.html, стили, скрипты, манифест, service worker
app.use(express.static(PUBLIC_DIR));

// 404: для API — JSON, для остального — простая страница
app.use((req, res) => {
	if (req.path.startsWith('/api/')) {
		return res.status(404).json({ error: 'Маршрут не найден.' });
	}
	res.status(404).type('html').send(
		'<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><title>404</title></head>' +
		'<body><h1>404 — страница не найдена</h1><p><a href="/">На главную</a></p></body></html>'
	);
});

// Ошибки: некорректный JSON — 400, всё остальное — 500
app.use((err, req, res, next) => {
	if (err.type === 'entity.parse.failed') {
		return res.status(400).json({ error: 'Некорректный JSON в теле запроса.' });
	}
	console.error('Ошибка сервера:', err);
	res.status(500).json({ error: 'Внутренняя ошибка сервера. Попробуйте позже.' });
});

function start() {
	const server = app.listen(PORT, () => {
		console.log('Server started on port ' + PORT);
		console.log('Откройте в браузере: http://localhost:' + PORT);
	});

	server.on('error', (err) => {
		if (err.code === 'EADDRINUSE') {
			console.error('Порт ' + PORT + ' уже занят. Закройте другую программу или запустите с другим портом.');
		} else {
			console.error('Не удалось запустить сервер:', err);
		}
		process.exit(1);
	});
}

// Запуск командой npm start; при подключении из тестов сервер не стартует
if (require.main === module) {
	start();
}

module.exports = app;
