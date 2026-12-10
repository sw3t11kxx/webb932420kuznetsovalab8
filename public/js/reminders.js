// Эмуляция напоминаний: раз в REFRESH_MS спрашиваем у сервера, для каких событий
// напоминание уже «сработало», и показываем сообщение (один раз на событие).

import { getReminders } from './api.js';
import { STORAGE_KEYS } from './config.js';
import { formatTime, minutesUntil } from './dates.js';
import { showToast } from './toast.js';

// Уже показанные напоминания помним в sessionStorage (до закрытия вкладки)
function loadNotified() {
	try {
		return new Set(JSON.parse(sessionStorage.getItem(STORAGE_KEYS.notified) || '[]'));
	} catch {
		return new Set();
	}
}

function saveNotified(notified) {
	try {
		sessionStorage.setItem(STORAGE_KEYS.notified, JSON.stringify([...notified]));
	} catch {
		// хранилище недоступно — напоминания просто могут показаться повторно
	}
}

const notified = loadNotified();

export async function checkReminders() {
	try {
		const { events } = await getReminders();
		for (const event of events) {
			// Ключ включает время: если событие перенесли, напомним заново
			const key = event.id + '|' + event.date_time;
			if (notified.has(key)) {
				continue;
			}
			notified.add(key);

			const minutes = Math.max(minutesUntil(event.date_time), 1);
			showToast(
				'Напоминание: «' + event.title + '» начнётся в ' + formatTime(event.date_time) +
				' (через ' + minutes + ' мин).',
				'reminder'
			);
		}
		saveNotified(notified);
	} catch (error) {
		// Нет сети или сервер недоступен — тихо пропускаем, попробуем в следующий раз
		console.debug('Проверка напоминаний не удалась:', error.message);
	}
}
