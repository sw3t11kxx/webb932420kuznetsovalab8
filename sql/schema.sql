-- Схема БД: календарь событий с напоминаниями (ЛР №8, вариант 18).
-- Выполняется при каждом запуске сервера (IF NOT EXISTS — повторный запуск безопасен).

CREATE TABLE IF NOT EXISTS events (
	id               INTEGER PRIMARY KEY AUTOINCREMENT,

	-- Название события: от 1 до 100 символов
	title            TEXT    NOT NULL CHECK (length(title) BETWEEN 1 AND 100),

	-- Дата и время начала: ISO 8601 в UTC строго в одном формате
	-- YYYY-MM-DDTHH:MM:SS.sssZ (его даёт Date.toISOString()).
	-- Благодаря единому формату строки сравниваются так же, как моменты времени,
	-- поэтому условия date_time >= ? и ORDER BY date_time работают без преобразований.
	date_time        TEXT    NOT NULL,

	-- Место проведения (необязательно)
	location         TEXT,

	-- За сколько минут до начала напомнить (положительное число)
	reminder_minutes INTEGER NOT NULL DEFAULT 15 CHECK (reminder_minutes > 0)
);

-- Индекс ускоряет выборки по периоду и сортировку по дате
CREATE INDEX IF NOT EXISTS idx_events_date_time ON events (date_time);
