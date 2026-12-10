// Регистрация service worker: статика кешируется, страница открывается без сети

export function registerServiceWorker() {
	if (!('serviceWorker' in navigator)) {
		console.error('Этот браузер не поддерживает service worker.');
		return;
	}
	navigator.serviceWorker.register('/sw.js').catch((error) => {
		console.error('Не удалось зарегистрировать service worker:', error);
	});
}
