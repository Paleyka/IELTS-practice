import { isDone } from './store.js';

// h('p', { class: 'note' }, 'текст', узел) — вставляет текст безопасно, без innerHTML.
export const h = (tag, props, ...children) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'value') node.value = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  return node;
};

export const en = (text, tag = 'span', props = {}) => h(tag, { lang: 'en', ...props }, text);
export const button = (label, onclick, kind = 'solid') => h('button', { type: 'button', class: `btn btn-${kind}`, onclick }, label);
export const link = (href, label, props = {}) => h('a', { href, ...props }, label);
export const verdict = (kind, ...children) => h('div', { class: `verdict ${kind}` }, ...children);

// Номера заданий: текущее, выполненные и следующее.
export const picker = (base, items, id, doneId, label = () => '') => {
  const index = Math.max(0, items.findIndex((i) => i.id === id));
  const nav = h('nav', { class: 'picker', 'aria-label': 'Задания' }, items.map((item, i) => {
    const done = isDone(doneId(item));
    const name = [`Задание ${i + 1}`, label(item), done && 'выполнено'].filter(Boolean).join(', ');
    return link(`${base}-${item.id}`, String(i + 1), { 'aria-current': i === index && 'page', class: done && 'done', title: label(item) || null, 'aria-label': name });
  }));
  return { item: items[index], nav, next: items[(index + 1) % items.length] };
};
