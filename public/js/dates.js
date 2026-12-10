// Работа с датами. Хранение и обмен с сервером — ISO 8601 в UTC,
// показ и выбор дат — по местному времени пользователя.

import { WEEK_DAYS } from './config.js';

const MS_IN_MINUTE = 60 * 1000;

const pad = (number) => String(number).padStart(2, '0');

// Форматтеры создаются один раз (создание Intl-объектов дорогое)
const timeFormat = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' });
const dayFormat = new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
const dateTimeFormat = new Intl.DateTimeFormat('ru-RU', {
	day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'
});

export function startOfDay(date) {
	const result = new Date(date);
	result.setHours(0, 0, 0, 0);
	return result;
}

export function addDays(date, days) {
	const result = new Date(date);
	result.setDate(result.getDate() + days);
	return result;
}

// Date → 'YYYY-MM-DD' (местное время), значение для <input type="date">
export function toDateInputValue(date) {
	return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
}

// 'YYYY-MM-DD' → Date (местная полночь)
export function parseDateInput(value) {
	const [year, month, day] = value.split('-').map(Number);
	return new Date(year, month - 1, day);
}

// ISO → 'YYYY-MM-DDTHH:MM' (местное время), значение для <input type="datetime-local">
export function toDatetimeLocalValue(iso) {
	const date = new Date(iso);
	return toDateInputValue(date) + 'T' + pad(date.getHours()) + ':' + pad(date.getMinutes());
}

// 'YYYY-MM-DDTHH:MM' (местное время) → ISO в UTC; null, если значение некорректно
export function fromDatetimeLocalValue(value) {
	if (!value) {
		return null;
	}
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

// Границы суток и недели для запроса к API: from включительно, to не включительно
export function dayRange(date) {
	const from = startOfDay(date);
	return { from: from.toISOString(), to: addDays(from, 1).toISOString() };
}

export function weekRange(date) {
	const from = startOfDay(date);
	return { from: from.toISOString(), to: addDays(from, WEEK_DAYS).toISOString() };
}

// Сколько минут до начала (отрицательное число, если уже началось)
export function minutesUntil(iso, now = new Date()) {
	return Math.round((new Date(iso).getTime() - now.getTime()) / MS_IN_MINUTE);
}

// Ключ дня для группировки событий: 'YYYY-MM-DD'
export function dayKey(iso) {
	return toDateInputValue(new Date(iso));
}

export const formatTime = (iso) => timeFormat.format(new Date(iso));
export const formatDay = (date) => dayFormat.format(date);
export const formatDateTime = (iso) => dateTimeFormat.format(new Date(iso));
