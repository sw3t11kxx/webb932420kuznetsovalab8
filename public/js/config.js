// Константы приложения (без «магических» чисел и строк в остальном коде)

export const SOON_MINUTES = 60;          // событие «скоро», если до начала не больше часа
export const REFRESH_MS = 30 * 1000;     // как часто обновлять индикаторы и проверять напоминания
export const TOAST_LIFETIME_MS = 20 * 1000;
export const WEEK_DAYS = 7;

export const LIMITS = {
	titleMax: 100,
	locationMax: 100,
	reminderMin: 1,
	reminderMax: 7 * 24 * 60,
	reminderDefault: 15
};

export const VIEWS = { LIST: 'list', DAY: 'day' };
export const FILTERS = { ALL: 'all', TODAY: 'today', WEEK: 'week', DATE: 'date' };
export const STATUSES = { PAST: 'past', SOON: 'soon', UPCOMING: 'upcoming' };

export const STORAGE_KEYS = {
	theme: 'lab8_theme',
	notified: 'lab8_notified'
};

export const THEMES = { DARK: 'theme-dark', LIGHT: 'theme-light' };
