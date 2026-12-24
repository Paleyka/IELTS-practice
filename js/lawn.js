import { h } from './dom.js';
import { books } from './books.js';

const art = (name, cls = name) => h('img', { class: `art ${cls}`, src: `assets/lawn/${name}.svg`, alt: '', draggable: 'false' });

// Кто лежит рядом с какой книгой.
const people = { words: 'reader', grammar: 'dreamer', ideas: 'hat', writing: 'writer' };

const spot = (book, [done, total]) => h('a', { class: `spot ${book.id}`, href: `#${book.id}` },
  h('span', { class: 'pose' },
    art(people[book.id], 'person'),
    h('img', { class: 'book', src: `assets/books/${book.number}/front.webp`, alt: '', draggable: 'false' })),
  h('span', { class: 'label', lang: 'en' }, h('b', {}, book.title), h('small', {}, `${done} of ${total} done`)));

export const lawn = (progress) => h('main', { class: 'lawn' },
  h('header', {}, h('h1', { tabindex: '-1' }, 'IELTS Writing'), h('p', { lang: 'en' }, 'Pick a book')),
  h('div', { class: 'scene' },
    ['guitar', 'cat', 'kid', 'ball', 'sandals'].map((name) => art(name)),
    books.map((book) => spot(book, progress(book.id)))),
  h('p', { class: 'legal' }, 'Независимый тренажёр General Training. Не связан с организаторами IELTS.'));
