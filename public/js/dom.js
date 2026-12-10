// Небольшие помощники для безопасной работы с DOM.
// Текст всегда вставляется как текст (textContent / текстовый узел), а не как HTML,
// поэтому данные из базы не могут внедрить разметку или скрипт (защита от XSS).

export function byId(id) {
	const element = document.getElementById(id);
	if (!element) {
		throw new Error('Элемент не найден: #' + id);
	}
	return element;
}

/**
 * Создаёт элемент: h('button', { class: 'btn', onClick: fn, 'aria-label': '...' }, 'Текст')
 * Свойства: class, text, onXxx (обработчик), остальное — атрибуты.
 * Значения null, undefined и false пропускаются.
 */
export function h(tag, props = {}, ...children) {
	const element = document.createElement(tag);

	for (const [name, value] of Object.entries(props)) {
		if (value === null || value === undefined || value === false) {
			continue;
		}
		if (name === 'class') {
			element.className = value;
		} else if (name === 'text') {
			element.textContent = value;
		} else if (name.startsWith('on') && typeof value === 'function') {
			element.addEventListener(name.slice(2).toLowerCase(), value);
		} else {
			element.setAttribute(name, value === true ? '' : String(value));
		}
	}

	for (const child of children.flat()) {
		if (child === null || child === undefined || child === false) {
			continue;
		}
		element.append(child instanceof Node ? child : String(child));
	}
	return element;
}
