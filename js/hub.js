// Страница книги: список тренировок, одна тренировка и смешанная подборка.
import { h, link, picker, button } from './dom.js';
import { types } from './tasks.js';
import { screens } from './views.js';
import { isDone, setDone } from './store.js';

const MIX = 6;
const key = (task) => `task:${task.id}`;
const activitiesOf = (data, bookId) => Object.entries(data.tasks.activities).filter(([, a]) => a.book === bookId);
const tasksOf = (data, activityId) => data.tasks.items.filter((t) => t.activity === activityId);
const count = (ids) => [ids.filter(isDone).length, ids.length];

export const progress = (data, bookId) => count([
  ...activitiesOf(data, bookId).flatMap(([id]) => tasksOf(data, id).map(key)),
  ...Object.values(screens[bookId]).flatMap((s) => s.ids?.(data) ?? []),
]);

const row = (href, { title, about }, share) => h('li', {}, h('a', { href }, h('b', {}, title), h('span', {}, about), share && h('small', {}, `${share[0]} из ${share[1]}`)));

const hub = (data, bookId) => {
  const own = Object.entries(screens[bookId]);
  const activities = activitiesOf(data, bookId);
  return h('section', {},
    activities.length > 0 && h('div', { class: 'mix' }, h('p', {}, h('b', {}, 'Нет времени выбирать?'), ` ${MIX} заданий разных типов, сначала те, что вы ещё не делали.`), link(`#${bookId}-mix`, 'Смешанная тренировка', { class: 'btn btn-solid' })),
    h('ul', { class: 'toc' },
      activities.map(([id, a]) => row(`#${bookId}-${id}`, a, count(tasksOf(data, id).map(key)))),
      own.filter(([, s]) => !s.reference).map(([id, s]) => row(`#${bookId}-${id}`, s, count(s.ids(data))))),
    own.some(([, s]) => s.reference) && [h('h2', {}, 'Справочник'), h('ul', { class: 'toc' }, own.filter(([, s]) => s.reference).map(([id, s]) => row(`#${bookId}-${id}`, s)))]);
};

const run = (data, task, after) => {
  const activity = data.tasks.activities[task.activity];
  const footer = h('div', { class: 'after' });
  let finished = false;
  const solved = (own = true) => {
    if (finished) return;
    finished = true;
    if (own) setDone(key(task));
    footer.append(after());
  };
  return h('div', { class: 'task-run' }, activity.intro && h('p', { class: 'hint' }, activity.intro), types[activity.type](task, solved), footer);
};

const activityPage = (data, bookId, activityId, taskId) => {
  const base = `#${bookId}-${activityId}`;
  const { item, nav, next } = picker(base, tasksOf(data, activityId), taskId, key);
  return h('section', {}, nav, run(data, item, () => link(`${base}-${next.id}`, 'Следующее задание →', { class: 'next-link' })));
};

// По одному заданию из каждой тренировки по кругу, невыполненные вперёд.
const pickMix = (data, bookId) => {
  const queues = activitiesOf(data, bookId).map(([id]) => tasksOf(data, id)
    .map((task) => ({ task, rank: (isDone(key(task)) ? 1 : 0) + Math.random() * 0.9 }))
    .sort((a, b) => a.rank - b.rank).map((x) => x.task));
  const picked = [];
  while (picked.length < MIX && queues.some((q) => q.length)) {
    for (const queue of queues) if (queue.length && picked.length < MIX) picked.push(queue.shift());
  }
  return picked;
};

const mix = (data, bookId) => {
  const root = h('section', {});
  let tasks = [];
  const show = (i) => {
    if (i === tasks.length) {
      root.replaceChildren(h('h2', { tabindex: '-1' }, 'Подборка пройдена'), h('p', {}, 'Возьмите ещё одну или закрепите навык в длинном задании.'),
        h('div', { class: 'actions' }, button('Ещё подборка', start), link(`#${bookId}`, 'Все тренировки', { class: 'btn btn-line' })));
    } else {
      const title = data.tasks.activities[tasks[i].activity].title;
      root.replaceChildren(h('p', { class: 'counter' }, `${i + 1} из ${tasks.length}`), h('h2', { tabindex: '-1' }, title),
        run(data, tasks[i], () => button(i + 1 < tasks.length ? 'Дальше' : 'Завершить', () => show(i + 1))),
        button('Пропустить', () => show(i + 1), 'line'));
    }
    if (root.isConnected) { root.querySelector('h2').focus({ preventScroll: true }); scrollTo(0, 0); }
  };
  function start() { tasks = pickMix(data, bookId); show(0); }
  start();
  return root;
};

// Возвращает заголовок и содержимое для адреса #книга-тренировка-задание.
export const bookPage = (data, bookId, part, itemId) => {
  if (part === 'mix' && activitiesOf(data, bookId).length) return { title: 'Смешанная тренировка', node: mix(data, bookId) };
  const activity = data.tasks.activities[part];
  if (activity?.book === bookId) return { title: activity.title, node: activityPage(data, bookId, part, itemId) };
  const screen = Object.hasOwn(screens[bookId], part ?? '') && screens[bookId][part];
  if (screen) return { title: screen.title, node: screen.view(data, itemId) };
  return { title: null, node: hub(data, bookId) };
};
