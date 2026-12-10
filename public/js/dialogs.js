// Модальные окна на элементе <dialog>: он сам ловит фокус внутри окна,
// закрывается по Esc и возвращает фокус на кнопку, которая его открыла.

import { byId } from './dom.js';
import { ApiError } from './api.js';
import { LIMITS } from './config.js';
import { fromDatetimeLocalValue, toDatetimeLocalValue } from './dates.js';
import { validateEventForm } from './validation.js';

const FIELD_NAMES = ['title', 'date_time', 'location', 'reminder_minutes'];

/**
 * Окно создания / редактирования события.
 * onSave(payload, editing) — функция, которая отправляет данные на сервер;
 * если она выбросит ApiError, ошибки покажутся в форме и окно останется открытым.
 */
export function createEventDialog(onSave) {
	const dialog = byId('event-dialog');
	const form = byId('event-form');
	const heading = byId('event-dialog-title');
	const formError = byId('form-error');
	const submitButton = byId('event-submit');

	const inputs = {
		title: byId('event-title'),
		date_time: byId('event-datetime'),
		location: byId('event-location'),
		reminder_minutes: byId('event-reminder')
	};

	let editing = null; // редактируемое событие (null — создаём новое)

	function setFieldError(field, message) {
		const input = inputs[field];
		const output = byId(input.id + '-error');
		output.textContent = message || '';
		output.hidden = !message;
		if (message) {
			input.setAttribute('aria-invalid', 'true');
		} else {
			input.removeAttribute('aria-invalid');
		}
	}

	function clearErrors() {
		FIELD_NAMES.forEach((field) => setFieldError(field, ''));
		formError.textContent = '';
		formError.hidden = true;
	}

	function showFieldErrors(errors) {
		let firstInvalid = null;
		for (const field of FIELD_NAMES) {
			setFieldError(field, errors[field]);
			if (errors[field] && !firstInvalid) {
				firstInvalid = inputs[field];
			}
		}
		if (firstInvalid) {
			firstInvalid.focus(); // фокус на первом неверном поле
		}
	}

	function readValues() {
		return {
			title: inputs.title.value,
			dateTime: inputs.date_time.value,
			location: inputs.location.value,
			reminder: inputs.reminder_minutes.value
		};
	}

	function open(event) {
		editing = event || null;
		clearErrors();
		heading.textContent = editing ? 'Изменить событие' : 'Новое событие';
		submitButton.textContent = editing ? 'Сохранить' : 'Добавить';

		inputs.title.value = editing ? editing.title : '';
		inputs.date_time.value = editing ? toDatetimeLocalValue(editing.date_time) : '';
		inputs.location.value = editing && editing.location ? editing.location : '';
		inputs.reminder_minutes.value = editing ? editing.reminder_minutes : LIMITS.reminderDefault;

		dialog.showModal();
		inputs.title.focus();
	}

	form.addEventListener('submit', async (submitEvent) => {
		submitEvent.preventDefault();
		clearErrors();

		const values = readValues();
		// Если дату не меняли (с точностью до минуты), «не в прошлом» не требуем
		// и отправляем исходное значение: так можно править уже прошедшие события.
		const dateUnchanged = editing !== null && values.dateTime === toDatetimeLocalValue(editing.date_time);

		const errors = validateEventForm(values, { requireFuture: !dateUnchanged });
		if (Object.keys(errors).length > 0) {
			showFieldErrors(errors);
			return;
		}

		const payload = {
			title: values.title.trim(),
			date_time: dateUnchanged ? editing.date_time : fromDatetimeLocalValue(values.dateTime),
			location: values.location.trim(),
			reminder_minutes: Number(values.reminder)
		};

		submitButton.disabled = true;
		try {
			await onSave(payload, editing);
			dialog.close();
		} catch (error) {
			if (error instanceof ApiError && Object.keys(error.fields).length > 0) {
				showFieldErrors(error.fields);
			}
			formError.textContent = error instanceof ApiError ? error.message : 'Не удалось сохранить событие.';
			formError.hidden = false;
		} finally {
			submitButton.disabled = false;
		}
	});

	byId('event-cancel').addEventListener('click', () => dialog.close());

	// Клик по затемнению (вне формы) закрывает окно
	dialog.addEventListener('click', (clickEvent) => {
		if (clickEvent.target === dialog) {
			dialog.close();
		}
	});

	return { open };
}

/** Окно подтверждения. Возвращает Promise<boolean>: true — пользователь подтвердил. */
export function confirmDialog(message) {
	const dialog = byId('confirm-dialog');
	byId('confirm-text').textContent = message;
	dialog.returnValue = '';

	return new Promise((resolve) => {
		dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), { once: true });
		dialog.showModal();
	});
}
