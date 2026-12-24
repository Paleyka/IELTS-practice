// Интерактивные задания из data/tasks.json. Каждый тип: (задание, solved) => узел.
import { h, en, button, verdict } from './dom.js';
import { parseSpots, checkRewrite, countWords } from './check.js';
import { getDraft, setDraft } from './store.js';

const live = () => h('div', { 'aria-live': 'polite' });
const shuffled = (list) => {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};
const prompt = (task) => task.prompt && h('p', { class: 'sentence small', lang: /[а-яё]/i.test(task.prompt) ? null : 'en' }, task.prompt);

// Один верный вариант. После ответа видно, почему выбранный вариант подходит или нет.
const choose = (task, solved) => {
  const options = task.keep ? task.options : shuffled(task.options);
  const list = h('div', { class: 'options' }, options.map(([text, right, why]) => {
    const note = h('span', { class: 'why' });
    const node = h('button', { type: 'button', class: 'option', onclick: () => {
      node.classList.add(right ? 'right' : 'wrong');
      note.textContent = why;
      if (!right) return;
      list.querySelectorAll('.option').forEach((o) => { o.disabled = true; });
      solved();
    } }, en(text), note);
    return node;
  }));
  return h('div', {}, task.question && h('p', { class: 'sentence small' }, task.question), prompt(task), h('div', { 'aria-live': 'polite' }, list));
};

// Несколько верных вариантов по образцу текста.
const multi = (task, solved) => {
  const result = live();
  const rows = task.options.map(([text, right, why]) => {
    const box = h('input', { type: 'checkbox' });
    const note = h('span', { class: 'why' });
    return { box, right, why, note, node: h('label', { class: 'option' }, h('span', {}, box, ' ', text), note) };
  });
  const check = () => {
    if (!rows.some((r) => r.box.checked)) return result.replaceChildren(verdict('mixed', 'Отметьте хотя бы один пункт.'));
    const missed = rows.filter((r) => r.right && !r.box.checked).length;
    const extra = rows.filter((r) => !r.right && r.box.checked).length;
    rows.forEach((r) => {
      r.box.disabled = true;
      r.node.classList.add(Boolean(r.right) === r.box.checked ? 'right' : 'wrong');
      r.note.textContent = `${r.right ? 'Снижает балл.' : 'Не проблема.'} ${r.why}`;
    });
    action.remove();
    solved();
    return result.replaceChildren(verdict(missed + extra ? 'mixed' : 'good', missed + extra ? `Пропущено: ${missed}. Отмечено зря: ${extra}. Прочитайте пояснения.` : 'Всё замечено верно.'));
  };
  const action = h('div', { class: 'actions' }, button('Проверить', check));
  return h('div', {}, h('p', { class: 'hint' }, task.prompt), en(task.sample, 'blockquote', { class: 'sample' }), h('div', { class: 'options' }, rows.map((r) => r.node)), action, result);
};

// Нажать на проблемные места в тексте.
const spot = (task, solved) => {
  const pieces = parseSpots(task.text);
  const total = pieces.filter((p) => p.fix).length;
  let found = 0;
  const status = h('p', { class: 'counter', 'aria-live': 'polite' }, `Найдено 0 из ${total}`);
  const notes = h('ul', { class: 'found', 'aria-live': 'polite' });
  const reveal = (piece, node, own) => {
    if (node.disabled) return;
    node.disabled = true;
    node.classList.add('fixed');
    node.replaceChildren(h('s', {}, piece.text), ' ', h('b', {}, piece.fix));
    notes.append(h('li', {}, en(piece.text, 's'), ' → ', h('b', {}, piece.fix), `. ${piece.why}`));
    found += 1;
    if (own) status.textContent = `Найдено ${found} из ${total}`;
    if (found === total) { action.remove(); if (own) status.textContent = 'Найдено всё.'; solved(own); }
  };
  const targets = [];
  const text = h('p', { class: 'spot-text', lang: 'en' }, pieces.map((piece) => {
    if (piece.fix) {
      const node = h('button', { type: 'button', class: 'word', onclick: () => reveal(piece, node, true) }, piece.text);
      targets.push([piece, node]);
      return node;
    }
    return piece.text.split(/(\s+)/).map((word) => {
      if (!/\w/.test(word)) return word;
      const node = h('button', { type: 'button', class: 'word', onclick: () => {
        node.classList.add('fine');
        status.textContent = `Здесь всё в порядке. Найдено ${found} из ${total}`;
      } }, word);
      return node;
    });
  }));
  const action = h('div', { class: 'actions' }, button('Показать остальные', () => {
    targets.forEach(([piece, node]) => reveal(piece, node, false));
    status.textContent = 'Все места показаны ниже.';
  }, 'line'));
  return h('div', {}, text, status, action, notes);
};

// Разложить по группам: у каждой фразы свой ряд кнопок.
const sort = (task, solved) => {
  let left = task.entries.length;
  const status = h('p', { class: 'counter', 'aria-live': 'polite' }, `Осталось: ${left}`);
  return h('div', {}, prompt(task), h('ul', { class: 'sort' }, shuffled(task.entries).map(([text, bucket]) => {
    const row = h('li', {}, en(text), h('div', { class: 'buckets', role: 'group', 'aria-label': text }, task.buckets.map((name, i) => {
      const node = h('button', { type: 'button', onclick: () => {
        if (i !== bucket) { node.classList.add('wrong'); node.disabled = true; status.textContent = `Не сюда. Осталось: ${left}`; return; }
        node.classList.add('right');
        row.querySelectorAll('button').forEach((b) => { b.disabled = true; });
        left -= 1;
        status.textContent = left ? `Верно. Осталось: ${left}` : 'Всё разложено.';
        if (!left) solved();
      } }, name);
      return node;
    })));
    return row;
  })), status);
};

// Восстановить порядок предложений.
const order = (task, solved) => {
  let pool = shuffled(task.parts);
  if (pool.every((p, i) => p === task.parts[i])) pool = [...pool].reverse();
  let placed = [];
  const source = h('div', { class: 'options' });
  const target = h('ol', { class: 'placed' });
  const result = live();
  const draw = () => {
    source.replaceChildren(...pool.filter((p) => !placed.includes(p)).map((p) => h('button', { type: 'button', class: 'option', onclick: () => { placed.push(p); result.replaceChildren(); draw(); source.querySelector('button')?.focus(); } }, en(p))));
    target.replaceChildren(...placed.map((p) => h('li', {}, h('button', { type: 'button', class: 'option', title: 'Вернуть', onclick: () => { placed = placed.filter((x) => x !== p); result.replaceChildren(); draw(); } }, en(p)))));
    if (placed.length < task.parts.length) return;
    const wrong = placed.findIndex((p, i) => p !== task.parts[i]);
    if (wrong < 0) {
      target.querySelectorAll('button').forEach((b) => { b.disabled = true; b.classList.add('right'); });
      result.replaceChildren(verdict('good', h('p', {}, 'Логика восстановлена.'), h('p', {}, task.why)));
      solved();
      return;
    }
    result.replaceChildren(verdict('mixed', h('p', {}, wrong ? `Первые верные: ${wrong}. Дальше порядок другой.` : 'Начало другое. Ищите предложение, которому не нужны отсылки к предыдущим.'),
      button(wrong ? 'Оставить верные' : 'Начать заново', () => { placed = placed.slice(0, wrong); result.replaceChildren(); draw(); }, 'line')));
  };
  draw();
  return h('div', {}, target, source, result);
};

// Переписать с условиями. Условия проверяются, язык сравнивается с образцом.
const rewrite = (task, solved) => {
  const key = `task:${task.id}`;
  const result = live();
  const model = () => h('p', {}, 'Один из вариантов: ', en(task.model, 'b'));
  const text = h('textarea', { rows: 3, lang: 'en', spellcheck: 'false', 'aria-label': 'Ваш вариант', value: getDraft(key), oninput: (e) => setDraft(key, e.target.value) });
  const rules = checkRewrite('', task).map((c) => c.label);
  const check = () => {
    if (!text.value.trim()) return text.focus();
    const failed = checkRewrite(text.value, task).filter((c) => !c.ok);
    if (failed.length) return result.replaceChildren(verdict('mixed', `Осталось: ${failed.map((c) => c.label).join('; ')}.`));
    if (countWords(text.value) < 5) return result.replaceChildren(verdict('mixed', 'Напишите полное предложение.'));
    solved();
    return result.replaceChildren(verdict('good', h('p', {}, 'Условия выполнены. Сравните грамматику и смысл с образцом.'), model()));
  };
  return h('div', {}, en(task.source, 'p', { class: 'sentence small' }), h('p', {}, 'Нужно ', rules.map((r, i) => [i > 0 && '; ', h('b', {}, r)]), '.'),
    text, h('div', { class: 'actions' }, button('Проверить', check), button('Показать образец', () => result.replaceChildren(verdict('mixed', model())), 'line')), result);
};

export const types = { choose, multi, spot, sort, order, rewrite };
