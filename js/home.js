import { h } from './dom.js';
import { books } from './books.js';

export const photo = (book, clip) => h('span', { class: `photo ${clip ? 'clipped' : ''}` }, h('img', { src: book.photo, alt: '' }));

const card = (book, [done, total], i) => h('a', { class: `card ${book.id}`, href: `#${book.id}`, lang: 'en' },
  photo(book, i % 2 === 1),
  h('span', { class: 'label' }, h('b', {}, book.title), h('small', {}, `${done} of ${total} done`)));

export const home = (progress) => h('main', { class: 'home' },
  h('header', { lang: 'en' },
    h('h1', { tabindex: '-1' }, 'IELTS Writing'),
    h('p', { class: 'note-card clipped' }, h('b', {}, 'General Training'), h('span', {}, 'Pick a section and practise'))),
  h('nav', { class: 'cards', 'aria-label': 'Разделы' }, books.map((book, i) => card(book, progress(book.id), i))),
  h('p', { class: 'legal' }, 'Независимый тренажёр. Не связан с организаторами IELTS.'));
