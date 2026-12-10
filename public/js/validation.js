// Проверка формы события в браузере (мгновенные подсказки).
// Те же правила проверяет сервер: на него нельзя полагаться только на клиентскую проверку.

import { LIMITS } from './config.js';
import { fromDatetimeLocalValue } from './dates.js';

/**
 * values: { title, dateTime, location, reminder } — строки из полей формы.
 * options.requireFuture: нужно ли, чтобы дата была в будущем.
 * Возвращает словарь «поле → сообщение»; пустой объект — ошибок нет.
 */
export function validateEventForm(values, options = {}) {
	const { requireFuture = true, now = Date.now() } = options;
	const errors = {};

	const title = values.title.trim();
	if (title === '') {
		errors.title = 'Введите название события.';
	} else if (title.length > LIMITS.titleMax) {
		errors.title = 'Название не длиннее ' + LIMITS.titleMax + ' символов.';
	}

	const iso = fromDatetimeLocalValue(values.dateTime);
	if (iso === null) {
		errors.date_time = 'Укажите дату и время.';
	} else if (requireFuture && new Date(iso).getTime() <= now) {
		errors.date_time = 'Дата и время должны быть в будущем.';
	}

	if (values.location.trim().length > LIMITS.locationMax) {
		errors.location = 'Место не длиннее ' + LIMITS.locationMax + ' символов.';
	}

	const reminder = Number(values.reminder);
	if (values.reminder.trim() === '' || !Number.isInteger(reminder) ||
		reminder < LIMITS.reminderMin || reminder > LIMITS.reminderMax) {
		errors.reminder_minutes =
			'Напоминание: целое число минут от ' + LIMITS.reminderMin + ' до ' + LIMITS.reminderMax + '.';
	}

	return errors;
}
