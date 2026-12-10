'use strict';

/*
 * Service worker: кеширует статику, чтобы страница открывалась без сети.
 * После изменения файлов увеличьте номер в CACHE_NAME (v1 -> v2).
 * API (/api/...) не кешируется: данные всегда берутся с сервера.
 */

const CACHE_NAME = 'events-static-v1';

const ASSETS = [
	'/',
	'/style.css',
	'/manifest.json',
	'/js/main.js',
	'/js/config.js',
	'/js/dom.js',
	'/js/dates.js',
	'/js/api.js',
	'/js/validation.js',
	'/js/render.js',
	'/js/dialogs.js',
	'/js/reminders.js',
	'/js/toast.js',
	'/js/theme.js',
	'/js/pwa.js',
	'/images/icon-192.png',
	'/images/icon-512.png',
	'/images/icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
	event.waitUntil(
		caches.open(CACHE_NAME)
			.then((cache) => cache.addAll(ASSETS))
			.then(() => self.skipWaiting())
	);
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches.keys()
			.then((keys) => Promise.all(
				keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
			))
			.then(() => self.clients.claim())
	);
});

self.addEventListener('fetch', (event) => {
	const request = event.request;
	if (request.method !== 'GET') { return; }

	const url = new URL(request.url);
	if (url.origin !== self.location.origin) { return; }
	if (url.pathname.startsWith('/api/')) { return; }

	// Страницы: сначала сеть, без сети — копия из кеша
	if (request.mode === 'navigate') {
		event.respondWith(
			fetch(request)
				.then((response) => {
					if (response.ok) {
						const copy = response.clone();
						caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
					}
					return response;
				})
				.catch(() => caches.match(request).then((cached) => cached || caches.match('/')))
		);
		return;
	}

	// Остальная статика: из кеша, в фоне обновляем
	event.respondWith(
		caches.match(request).then((cached) => {
			const network = fetch(request)
				.then((response) => {
					if (response && response.ok) {
						const copy = response.clone();
						caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
					}
					return response;
				})
				.catch(() => cached);
			return cached || network;
		})
	);
});
