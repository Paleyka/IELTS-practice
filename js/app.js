import { h } from './dom.js';
import { books } from './books.js';
import { shelf, selectBook } from './shelf.js';
import { views, progress } from './views.js';

const app = document.getElementById('app');
const names = ['vocabulary', 'cliches', 'grammar', 'condense', 'expand', 'letters', 'prompts'];

const page = (data, book, tab, item) => h('main', { class: 'reading' },
  h('header', {},
    h('a', { class: 'to-shelf', href: '#shelf' }, '← К полке'),
    h('img', { class: 'thumb', src: `assets/books/${book.number}/front.webp`, alt: '' }),
    h('h1', { tabindex: '-1' }, book.title),
    Object.keys(book.tabs).length > 0 && h('nav', { class: 'tabs', 'aria-label': 'Разделы книги' }, Object.entries(book.tabs).map(([id, title]) =>
      h('a', { href: `#${book.id}-${id}`, 'aria-current': id === tab && 'page' }, title)))),
  h('div', { class: 'sheet-page' }, views[book.id][tab](data, item)));

const start = async () => {
  const loaded = await Promise.all(names.map(async (name) => {
    const response = await fetch(`data/${name}.json`);
    if (!response.ok) throw new Error(`${name}: ${response.status}`);
    return [name, await response.json()];
  }));
  const data = Object.fromEntries(loaded);
  let shown = null;
  const render = () => {
    // Адрес: #книга-вкладка-задание, а у книги без вкладок #книга-задание. В id задания могут быть дефисы.
    const [bookId, ...rest] = location.hash.slice(1).split('-');
    const book = books.find((b) => b.id === bookId);
    if (!book) {
      app.replaceChildren(shelf(progress(data)));
      document.title = 'IELTS Writing: тренажёр';
      if (shown) app.querySelector('[data-pos="center"]').focus({ preventScroll: true });
    } else {
      selectBook(book.id);
      const tabs = Object.keys(book.tabs);
      const tab = tabs.length ? (tabs.includes(rest[0]) ? rest[0] : tabs[0]) : '';
      app.replaceChildren(page(data, book, tab, rest.slice(tabs.length ? 1 : 0).join('-')));
      document.title = `${book.title} | IELTS Writing`;
      if (shown !== book.id) app.querySelector('h1').focus({ preventScroll: true });
    }
    shown = book?.id ?? 'shelf';
    scrollTo(0, 0);
  };
  addEventListener('hashchange', render);
  render();
};

start().catch((error) => {
  console.error(error);
  app.replaceChildren(h('p', { class: 'failed' }, 'Не удалось загрузить материалы. Обновите страницу. Если сайт открыт как файл с диска, запустите его через локальный сервер, как описано в README.'));
});
