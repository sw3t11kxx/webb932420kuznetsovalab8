'use strict';

/*
 * Проверка данных события на сервере (то же самое проверяет и клиент,
 * но на сервер нельзя полагаться на проверку в браузере).
 */

const LIMITS = {
	titleMax: 100,
	locationMax: 100,
	reminderMin: 1,
	reminderMax: 7 * 24 * 60, // не больше недели
	reminderDefault: 15
};

// ISO 8601 с обязательным часовым поясом (Z или +03:00), иначе момент времени неоднозначен
const ISO_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

// Возвращает дату в формате toISOString() или null, если строка некорректна
function normalizeIso(value) {
	if (typeof value !== 'string' || !ISO_WITH_ZONE.test(value)) {
		return null;
	}
	const time = Date.parse(value);
	return Number.isNaN(time) ? null : new Date(time).toISOString();
}

function validateTitle(value, fields) {
	if (typeof value !== 'string' || value.trim() === '') {
		fields.title = 'Введите название события.';
		return undefined;
	}
	if (value.trim().length > LIMITS.titleMax) {
		fields.title = 'Название не длиннее ' + LIMITS.titleMax + ' символов.';
		return undefined;
	}
	return value.trim();
}

function validateLocation(value, fields) {
	if (value === undefined || value === null || value === '') {
		return null;
	}
	if (typeof value !== 'string' || value.trim().length > LIMITS.locationMax) {
		fields.location = 'Место не длиннее ' + LIMITS.locationMax + ' символов.';
		return undefined;
	}
	return value.trim() === '' ? null : value.trim();
}

function validateReminder(value, fields) {
	if (typeof value !== 'number' || !Number.isInteger(value) ||
		value < LIMITS.reminderMin || value > LIMITS.reminderMax) {
		fields.reminder_minutes =
			'Напоминание: целое число минут от ' + LIMITS.reminderMin + ' до ' + LIMITS.reminderMax + '.';
		return undefined;
	}
	return value;
}

/*
 * Проверяет тело запроса.
 *   current — существующее событие (для PUT: недостающие поля берутся из него)
 *   now     — текущий момент в миллисекундах (передаётся для тестов)
 * Возвращает { value } или { fields } (словарь «поле → сообщение об ошибке»).
 *
 * Правило «дата не в прошлом» действует при создании и при изменении даты;
 * если дату не меняли, прошедшее событие можно редактировать (например, поправить название).
 */
function validateEvent(body, options) {
	const current = options && options.current ? options.current : null;
	const now = options && options.now !== undefined ? options.now : Date.now();
	const data = body && typeof body === 'object' ? body : {};
	const fields = {};
	const value = {};

	// title
	if (data.title !== undefined || !current) {
		value.title = validateTitle(data.title, fields);
	} else {
		value.title = current.title;
	}

	// date_time
	if (data.date_time !== undefined || !current) {
		const iso = normalizeIso(data.date_time);
		if (iso === null) {
			fields.date_time = 'Укажите дату и время (ISO 8601 с часовым поясом, например 2030-01-15T18:30:00Z).';
		} else if ((!current || iso !== current.date_time) && Date.parse(iso) <= now) {
			fields.date_time = 'Дата и время должны быть в будущем.';
		} else {
			value.date_time = iso;
		}
	} else {
		value.date_time = current.date_time;
	}

	// location
	if (data.location !== undefined || !current) {
		value.location = validateLocation(data.location, fields);
	} else {
		value.location = current.location;
	}

	// reminder_minutes (при создании необязательно: по умолчанию 15)
	if (data.reminder_minutes !== undefined) {
		value.reminder_minutes = validateReminder(data.reminder_minutes, fields);
	} else {
		value.reminder_minutes = current ? current.reminder_minutes : LIMITS.reminderDefault;
	}

	return Object.keys(fields).length > 0 ? { fields: fields } : { value: value };
}

module.exports = { LIMITS, normalizeIso, validateEvent };
