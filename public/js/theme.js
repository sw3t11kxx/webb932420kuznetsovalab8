// Тёмная и светлая тема: класс на <body>, выбор сохраняется в localStorage

import { STORAGE_KEYS, THEMES } from './config.js';

function readTheme() {
	try {
		const saved = localStorage.getItem(STORAGE_KEYS.theme);
		return saved === THEMES.LIGHT ? THEMES.LIGHT : THEMES.DARK;
	} catch (error) {
		console.error('Не удалось прочитать тему из localStorage:', error);
		return THEMES.DARK;
	}
}

function applyTheme(theme, button) {
	const isLight = theme === THEMES.LIGHT;
	document.body.classList.remove(THEMES.DARK, THEMES.LIGHT);
	document.body.classList.add(theme);
	document.documentElement.style.colorScheme = isLight ? 'light' : 'dark';
	button.textContent = isLight ? 'Тёмная тема' : 'Светлая тема';
	button.setAttribute('aria-pressed', String(isLight));
}

export function initTheme(button) {
	applyTheme(readTheme(), button);

	button.addEventListener('click', () => {
		const next = document.body.classList.contains(THEMES.LIGHT) ? THEMES.DARK : THEMES.LIGHT;
		applyTheme(next, button);
		try {
			localStorage.setItem(STORAGE_KEYS.theme, next);
		} catch (error) {
			console.error('Не удалось сохранить тему в localStorage:', error);
		}
	});
}
