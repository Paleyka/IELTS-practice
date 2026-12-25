import { h } from './dom.js';
import { books } from './books.js';
import { home, photo } from './home.js';
import { bookPage, progress } from './hub.js';

const app = document.getElementById('app');
const names = ['vocabulary', 'cliches', 'grammar', 'punctuation', 'condense', 'expand', 'letters', 'prompts', 'tasks'];

const page = (book, { title, node }) => h('main', { class: 'reading' },
  h('a', { class: 'to-shelf', href: title ? `#${book.id}` : '#home' }, title ? `← ${book.title}` : '← На главную'),
  h('div', { class: `sheet-page ${title ? '' : 'cover'}` },
    h('header', {}, h('h1', { tabindex: '-1', lang: title ? null : 'en' }, title ?? book.title), !title && photo(book, true)),
    node));

const start = async () => {
  const loaded = await Promise.all(names.map(async (name) => {
    const response = await fetch(`data/${name}.json`);
    if (!response.ok) throw new Error(`${name}: ${response.status}`);
    return [name, await response.json()];
  }));
  const data = Object.fromEntries(loaded);
  let shown = null;
  let shownPart = null;
  const render = () => {
    // Адрес: #книга-тренировка-задание. В id задания могут быть дефисы.
    const [bookId, ...rest] = location.hash.slice(1).split('-');
    const book = books.find((b) => b.id === bookId);
    if (!book) {
      app.replaceChildren(home((id) => progress(data, id)));
      document.title = 'IELTS Writing: тренажёр';
      shownPart = null;
      if (shown) app.querySelector(`.card.${shown}`)?.focus({ preventScroll: true });
    } else {
      const view = bookPage(data, book.id, rest[0], rest.slice(1).join('-'));
      app.replaceChildren(page(book, view));
      document.title = `${view.title ?? book.title} | IELTS Writing`;
      const place = `${book.id}-${rest[0] ?? ''}`;
      if (shownPart !== place) app.querySelector('h1').focus({ preventScroll: true });
      shownPart = place;
    }
    shown = book?.id ?? 'home';
    scrollTo(0, 0);
  };
  addEventListener('hashchange', render);
  render();
};

start().catch((error) => {
  console.error(error);
  app.replaceChildren(h('p', { class: 'failed' }, 'Не удалось загрузить материалы. Обновите страницу. Если сайт открыт как файл с диска, запустите его через локальный сервер, как описано в README.'));
});
