// Страница книги: список тренировок, одна тренировка и смешанная подборка.
import { h, link, picker, button } from './dom.js';
import { types } from './tasks.js';
import { screens } from './views.js';
import { isDone, setDone, isDue, schedule, getDraft, setDraft } from './store.js';

const MIX = 6;
const STAGES = { 1: ['Заметить', 'Увидеть, как это работает'], 2: ['Отработать', 'Сделать с опорой'], 3: ['Применить', 'Написать своё'] };
const key = (task) => `task:${task.id}`;
const activitiesOf = (data, bookId) => Object.entries(data.tasks.activities).filter(([, a]) => a.book === bookId);
const tasksOf = (data, activityId) => data.tasks.items.filter((t) => t.activity === activityId);
const dueOf = (data, bookId) => activitiesOf(data, bookId).flatMap(([id]) => tasksOf(data, id)).filter((t) => isDue(key(t)));
const count = (ids) => [ids.filter(isDone).length, ids.length];

export const progress = (data, bookId) => count([
  ...activitiesOf(data, bookId).flatMap(([id]) => tasksOf(data, id).map(key)),
  ...Object.values(screens[bookId]).flatMap((s) => s.ids?.(data) ?? []),
]);

const row = (href, { title, about }, share) => h('li', {}, h('a', { href }, h('b', {}, title), h('span', {}, about), share && h('small', {}, `${share[0]} из ${share[1]}`)));

const hub = (data, bookId) => {
  const own = Object.entries(screens[bookId]);
  const activities = activitiesOf(data, bookId);
  const due = dueOf(data, bookId).length;
  const entries = [
    ...own.filter(([, s]) => s.stage === 1).map(([id, s]) => ({ stage: 1, node: row(`#${bookId}-${id}`, s, count(s.ids(data))) })),
    ...activities.map(([id, a]) => ({ stage: a.stage, group: a.group, node: row(`#${bookId}-${id}`, a, count(tasksOf(data, id).map(key))) })),
    ...own.filter(([, s]) => !s.reference && !s.group && s.stage !== 1).map(([id, s]) => ({ stage: s.stage, node: row(`#${bookId}-${id}`, s, count(s.ids(data))) })),
  ];
  const groups = [...new Set(activities.map(([, a]) => a.group).filter(Boolean))];
  const staged = activities.length > 0;
  return h('section', {},
    activities.length > 0 && h('div', { class: 'mix' }, h('p', {}, h('b', {}, 'Нет времени выбирать?'), ` ${MIX} заданий разных типов, сначала те, что вы ещё не делали.`), link(`#${bookId}-mix`, 'Смешанная тренировка', { class: 'btn btn-solid' })),
    due > 0 && h('div', { class: 'mix again' }, h('p', {}, h('b', {}, `Пора повторить: ${due}.`), ' Здесь раньше были ошибки.'), link(`#${bookId}-review`, 'Повторить', { class: 'btn btn-solid' })),
    staged ? Object.entries(STAGES).map(([n, [title, about]]) => {
      const rows = entries.filter((e) => !e.group && e.stage === Number(n));
      return rows.length > 0 && h('div', { class: 'stage' }, h('h2', {}, title), h('p', { class: 'hint' }, about), h('ul', { class: 'toc' }, rows.map((e) => e.node)));
    }) : h('ul', { class: 'toc' }, entries.map((e) => e.node)),
    groups.map((name) => h('div', { class: 'stage' }, h('h2', {}, name), h('p', { class: 'hint' }, 'Карточки с правилами и практика на заданиях IELTS'),
      h('ul', { class: 'toc' }, own.filter(([, s]) => s.group === name).map(([id, s]) => row(`#${bookId}-${id}`, s)), entries.filter((e) => e.group === name).map((e) => e.node)))),
    own.some(([, s]) => s.reference) && [h('h2', {}, 'Справочник'), h('ul', { class: 'toc' }, own.filter(([, s]) => s.reference).map(([id, s]) => row(`#${bookId}-${id}`, s)))]);
};

// Перенос: то же самое, но в своём предложении. Сайт его не проверяет, только сохраняет.
const transfer = (task, text) => {
  const id = `own:${task.id}`;
  return h('label', { class: 'own' }, h('b', {}, 'Теперь своё. '), text,
    h('textarea', { rows: 2, lang: 'en', spellcheck: 'false', value: getDraft(id), oninput: (e) => setDraft(id, e.target.value) }),
    h('small', {}, 'Сохраняется само. Сайт это не проверяет: перечитайте вслух или покажите преподавателю.'));
};

const run = (data, task, after, report = () => {}) => {
  const activity = data.tasks.activities[task.activity];
  const footer = h('div', { class: 'after' });
  let finished = false;
  let clean = true;
  const slip = () => { clean = false; };
  const solved = (own = true) => {
    if (finished) return;
    finished = true;
    if (own) setDone(key(task));
    schedule(key(task), own && clean);
    report(own && clean);
    if (!clean) footer.append(h('p', { class: 'hint' }, 'Это задание вернётся завтра на повторение.'));
    if (activity.transfer) footer.append(transfer(task, activity.transfer));
    footer.append(after());
  };
  return h('div', { class: 'task-run' }, activity.intro && h('p', { class: 'hint' }, activity.intro), types[activity.type](task, solved, slip), footer);
};

const activityPage = (data, bookId, activityId, taskId) => {
  const base = `#${bookId}-${activityId}`;
  const { item, nav, next } = picker(base, tasksOf(data, activityId), taskId, key);
  return h('section', {}, nav, run(data, item, () => link(`${base}-${next.id}`, 'Следующее задание →', { class: 'next-link' })));
};

// Подборка: сначала по одной тренировке с каждого этапа, потом остальные. Невыполненные задания вперёд.
const pickMix = (data, bookId) => {
  const seen = new Set();
  const queues = activitiesOf(data, bookId)
    .map(([id, a]) => ({ stage: a.stage, order: Math.random(), tasks: tasksOf(data, id)
      .map((task) => ({ task, rank: (isDone(key(task)) ? 1 : 0) + Math.random() * 0.9 }))
      .sort((x, y) => x.rank - y.rank).map((x) => x.task) }))
    .sort((x, y) => x.order - y.order)
    .map((q) => { const first = !seen.has(q.stage); seen.add(q.stage); return { ...q, first }; })
    .sort((x, y) => y.first - x.first);
  const picked = [];
  while (picked.length < MIX && queues.some((q) => q.tasks.length)) {
    for (const q of queues) if (q.tasks.length && picked.length < MIX) picked.push({ stage: q.stage, task: q.tasks.shift() });
  }
  return picked.sort((x, y) => x.stage - y.stage).map((x) => x.task);
};

// Задания подряд: смешанная подборка или повторение ошибок.
const session = (data, bookId, { pick, again, empty }) => {
  const root = h('section', {});
  const back = () => link(`#${bookId}`, 'Все тренировки', { class: 'btn btn-line' });
  let tasks = [];
  let clean = 0;
  let answered = 0;
  const show = (i) => {
    if (!tasks.length) root.replaceChildren(h('h2', { tabindex: '-1' }, 'Повторять пока нечего'), h('p', {}, empty), h('div', { class: 'actions' }, back()));
    else if (i === tasks.length) {
      root.replaceChildren(h('h2', { tabindex: '-1' }, 'Подборка пройдена'),
        h('p', {}, `Без ошибок: ${clean} из ${tasks.length}.`, answered > clean && ' Задания с ошибками вернутся завтра.', answered < tasks.length && ` Пропущено: ${tasks.length - answered}.`),
        h('div', { class: 'actions' }, again && button(again, start), back()));
    } else {
      const title = data.tasks.activities[tasks[i].activity].title;
      root.replaceChildren(h('p', { class: 'counter' }, `${i + 1} из ${tasks.length}`), h('h2', { tabindex: '-1' }, title),
        run(data, tasks[i], () => { skip.remove(); return button(i + 1 < tasks.length ? 'Дальше' : 'Завершить', () => show(i + 1)); }, (ok) => { answered += 1; if (ok) clean += 1; }));
      const skip = button('Пропустить', () => show(i + 1), 'line');
      root.append(skip);
    }
    if (root.isConnected) { root.querySelector('h2').focus({ preventScroll: true }); scrollTo(0, 0); }
  };
  function start() { tasks = pick(); clean = 0; answered = 0; show(0); }
  start();
  return root;
};

// Возвращает заголовок и содержимое для адреса #книга-тренировка-задание.
export const bookPage = (data, bookId, part, itemId) => {
  if (part === 'mix' && activitiesOf(data, bookId).length) return { title: 'Смешанная тренировка', node: session(data, bookId, { pick: () => pickMix(data, bookId), again: 'Ещё подборка' }) };
  if (part === 'review' && activitiesOf(data, bookId).length) return { title: 'Повторение', node: session(data, bookId, { pick: () => dueOf(data, bookId), empty: 'Сюда попадают задания с ошибками: на следующий день, потом через 3 и 7 дней.' }) };
  const activity = data.tasks.activities[part];
  if (activity?.book === bookId) return { title: activity.title, node: activityPage(data, bookId, part, itemId) };
  const screen = Object.hasOwn(screens[bookId], part ?? '') && screens[bookId][part];
  if (screen) return { title: screen.title, node: screen.view(data, itemId) };
  return { title: null, node: hub(data, bookId) };
};
