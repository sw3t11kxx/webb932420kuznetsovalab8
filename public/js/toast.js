// Всплывающие сообщения (в области aria-live, поэтому их озвучивают скринридеры)

import { byId, h } from './dom.js';
import { TOAST_LIFETIME_MS } from './config.js';

/** kind: 'info' | 'error' | 'reminder' */
export function showToast(text, kind = 'info') {
	const region = byId('toast-region');

	const toast = h('div', { class: 'toast toast--' + kind },
		h('p', { class: 'toast__text', text: text }),
		h('button', {
			type: 'button',
			class: 'toast__close',
			'aria-label': 'Закрыть сообщение',
			text: '×',
			onClick: () => toast.remove()
		})
	);

	region.append(toast);
	setTimeout(() => toast.remove(), TOAST_LIFETIME_MS);
}
