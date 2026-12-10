// Все запросы к серверу в одном месте. Любая ошибка превращается в ApiError
// с понятным текстом, который можно показать пользователю.

const BASE_URL = '/api/events';

const DEFAULT_MESSAGES = {
	400: 'Проверьте введённые данные.',
	404: 'Событие не найдено (возможно, его уже удалили).',
	500: 'Ошибка сервера. Попробуйте позже.'
};

export class ApiError extends Error {
	constructor(status, message, fields = {}) {
		super(message);
		this.name = 'ApiError';
		this.status = status; // 0 — нет связи с сервером
		this.fields = fields; // ошибки по полям формы (при 400)
	}
}

async function request(path, options = {}) {
	let response;
	try {
		response = await fetch(BASE_URL + path, {
			headers: { 'Content-Type': 'application/json' },
			...options
		});
	} catch {
		throw new ApiError(0, 'Нет связи с сервером. Проверьте подключение к сети.');
	}

	let data = null;
	try {
		data = await response.json();
	} catch {
		// тело ответа пустое или не JSON — используем сообщение по умолчанию
	}

	if (!response.ok) {
		const message = (data && data.error) || DEFAULT_MESSAGES[response.status] || 'Ошибка ' + response.status;
		throw new ApiError(response.status, message, (data && data.fields) || {});
	}
	return data;
}

export function listEvents({ from, to } = {}) {
	const params = new URLSearchParams();
	if (from) { params.set('from', from); }
	if (to) { params.set('to', to); }
	const query = params.toString();
	return request(query ? '?' + query : '');
}

export const getReminders = () => request('/reminders');

export const createEvent = (payload) =>
	request('', { method: 'POST', body: JSON.stringify(payload) });

export const updateEvent = (id, payload) =>
	request('/' + id, { method: 'PUT', body: JSON.stringify(payload) });

export const deleteEvent = (id) => request('/' + id, { method: 'DELETE' });
