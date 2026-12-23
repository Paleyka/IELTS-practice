import { h } from './dom.js';
import { books } from './books.js';

let current = 0;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const face = (name, src) => h('img', { class: `face ${name}`, src: `assets/books/${src}`, alt: '', draggable: 'false' });

const bookNode = (book) => h('button', { type: 'button', class: 'book' },
  h('span', { class: 'shadow' }),
  h('span', { class: 'box' },
    face('back', 'shared/back.png'),
    face('pages', 'shared/pages.png'),
    face('spine', `${book.number}/spine.png`),
    h('span', { class: 'face paper' }),
    h('span', { class: 'cover' }, face('front', `${book.number}/front.webp`), face('inside', 'shared/back.png'))));

export const shelf = (progress) => {
  const nodes = books.map(bookNode);
  const title = h('h1', {});
  const about = h('p', { class: 'about' });
  const stat = h('p', { class: 'stat' });
  const open = () => {
    const go = () => { location.hash = `#/${books[current].id}`; };
    if (reducedMotion.matches) return go();
    if (root.classList.contains('opening')) return;
    root.classList.add('opening');
    setTimeout(go, 750);
  };
  const place = () => {
    nodes.forEach((node, i) => {
      const offset = (i - current + books.length) % books.length;
      node.dataset.pos = ['center', 'right', 'hidden', 'left'][offset];
      node.tabIndex = offset === 2 ? -1 : 0;
      node.toggleAttribute('aria-hidden', offset === 2);
      node.setAttribute('aria-label', `${offset ? 'Выбрать' : 'Открыть'}: ${books[i].title}`);
    });
    title.textContent = books[current].title;
    about.textContent = books[current].about;
    stat.textContent = progress(books[current].id);
  };
  const turn = (step) => {
    if (root.classList.contains('opening')) return;
    current = (current + step + books.length) % books.length;
    place();
  };

  let startX = null;
  let swiped = false;
  const stage = h('div', {
    class: 'stage',
    onpointerdown: (e) => { startX = e.clientX; swiped = false; },
    onpointerup: (e) => {
      const dx = startX === null ? 0 : e.clientX - startX;
      startX = null;
      if (Math.abs(dx) > 40) { swiped = true; turn(dx < 0 ? 1 : -1); }
    },
    onpointercancel: () => { startX = null; },
  }, h('div', { class: 'board' }), nodes);
  nodes.forEach((node, i) => node.addEventListener('click', (e) => {
    // Клик, которым закончился свайп, не должен открывать книгу.
    if (swiped && e.detail) { swiped = false; return; }
    if (i === current) open();
    else turn(node.dataset.pos === 'left' ? -1 : 1);
  }));

  const arrow = (label, sign, step) => h('button', { type: 'button', class: 'arrow', 'aria-label': label, onclick: () => turn(step) }, sign);
  const root = h('main', {
    class: 'shelf',
    onkeydown: (e) => {
      if (e.key === 'ArrowLeft') turn(-1);
      if (e.key === 'ArrowRight') turn(1);
    },
  },
  h('p', { class: 'site' }, 'IELTS Writing, General Training'),
  stage,
  h('div', { class: 'caption' },
    arrow('Предыдущая книга', '←', -1),
    h('div', { class: 'caption-text', 'aria-live': 'polite' }, title, about, stat),
    arrow('Следующая книга', '→', 1)),
  h('button', { type: 'button', class: 'btn btn-solid open', onclick: open }, 'Открыть книгу'),
  h('p', { class: 'legal' }, 'Независимый тренажёр. Не связан с организаторами IELTS.'));
  place();
  return root;
};

export const selectBook = (id) => { current = Math.max(0, books.findIndex((b) => b.id === id)); };
