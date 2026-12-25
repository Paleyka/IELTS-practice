// Интерактивные задания из data/tasks.json. Каждый тип: (задание, solved, slip) => узел.
// solved(own) — задание закончено, own = false, если ответ открыли. slip() — была ошибка, задание вернётся на повторение.
import { h, en, button, verdict } from './dom.js';
import { parseSpots, parseMarks, checkRewrite, countWords } from './check.js';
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
const context = (task) => task.context && h('p', { class: 'context', lang: /[а-яё]/i.test(task.context) ? null : 'en' }, task.context);
const prompt = (task) => task.prompt && h('p', { class: 'sentence small', lang: /[а-яё]/i.test(task.prompt) ? null : 'en' }, task.prompt);

// Один верный вариант. После ответа видно, почему выбранный вариант подходит или нет.
const choose = (task, solved, slip) => {
  const list = h('div', { class: 'options' }, shuffled(task.options).map(([text, right, why]) => {
    const note = h('span', { class: 'why' });
    const node = h('button', { type: 'button', class: 'option', onclick: () => {
      node.classList.add(right ? 'right' : 'wrong');
      note.textContent = why;
      if (!right) return slip();
      list.querySelectorAll('.option').forEach((o) => { o.disabled = true; });
      return solved();
    } }, en(text), note);
    return node;
  }));
  return h('div', {}, task.question && h('p', { class: 'sentence small' }, task.question), prompt(task), h('div', { 'aria-live': 'polite' }, list));
};

// Несколько верных вариантов по образцу текста.
const multi = (task, solved, slip) => {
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
    if (missed + extra) slip();
    solved();
    return result.replaceChildren(verdict(missed + extra ? 'mixed' : 'good', missed + extra ? `Пропущено: ${missed}. Отмечено зря: ${extra}. Прочитайте пояснения.` : 'Всё замечено верно.'));
  };
  const action = h('div', { class: 'actions' }, button('Проверить', check));
  return h('div', {}, h('p', { class: 'hint' }, task.prompt), en(task.sample, 'blockquote', { class: 'sample' }), h('div', { class: 'options' }, rows.map((r) => r.node)), action, result);
};

// Нажать на проблемные места в тексте.
const spot = (task, solved, slip) => {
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
        slip();
        status.textContent = `Здесь всё в порядке. Найдено ${found} из ${total}`;
      } }, word);
      return node;
    });
  }));
  const action = h('div', { class: 'actions' }, button('Показать остальные', () => {
    slip();
    targets.forEach(([piece, node]) => reveal(piece, node, false));
    status.textContent = 'Все места показаны ниже.';
  }, 'line'));
  return h('div', {}, context(task), text, status, action, notes);
};

// Разложить по группам: у каждой фразы свой ряд кнопок.
const sort = (task, solved, slip) => {
  let left = task.entries.length;
  const status = h('p', { class: 'counter', 'aria-live': 'polite' }, `Осталось: ${left}`);
  const why = live();
  return h('div', {}, prompt(task), h('ul', { class: 'sort' }, shuffled(task.entries).map(([text, bucket]) => {
    const row = h('li', {}, en(text), h('div', { class: 'buckets', role: 'group', 'aria-label': text }, task.buckets.map((name, i) => {
      const node = h('button', { type: 'button', onclick: () => {
        if (i !== bucket) { slip(); node.classList.add('wrong'); node.disabled = true; status.textContent = `Не сюда. Осталось: ${left}`; return; }
        node.classList.add('right');
        row.querySelectorAll('button').forEach((b) => { b.disabled = true; });
        left -= 1;
        status.textContent = left ? `Верно. Осталось: ${left}` : 'Всё разложено.';
        if (left) return;
        if (task.why) why.replaceChildren(verdict('plain', task.why));
        solved();
      } }, name);
      return node;
    })));
    return row;
  })), status, why);
};

// Расставить знаки: каждое нажатие меняет знак между словами.
const MARKS = ['', ',', ';'];
const MARK_NAMES = { '': 'ничего', ',': 'запятая', ';': 'точка с запятой' };
const punctuate = (task, solved, slip) => {
  const result = live();
  const slots = [];
  let last = '';
  let failures = 0;
  const text = h('p', { class: 'spot-text', lang: 'en' }, parseMarks(task.text).map((piece) => {
    if (piece.text) { last = piece.text; return piece.text; }
    const word = last.trim().split(' ').pop();
    const slot = { ...piece, word, value: '' };
    slot.set = (value) => {
      slot.value = value;
      slot.node.textContent = value;
      slot.node.classList.toggle('empty', !value);
      slot.node.classList.remove('wrong');
      slot.node.setAttribute('aria-label', `После ${word}: ${MARK_NAMES[value]}`);
    };
    slot.node = h('button', { type: 'button', class: 'slot', onclick: () => slot.set(MARKS[(MARKS.indexOf(slot.value) + 1) % MARKS.length]) });
    slot.set('');
    slots.push(slot);
    return slot.node;
  }));
  const reasons = (list) => h('ul', {}, list.map((s) => h('li', {}, 'После ', en(s.word, 'b'), ': ', s.why)));
  const finish = (own) => {
    slots.forEach((s) => { s.set(s.mark); s.node.disabled = true; s.node.classList.add('right'); });
    action.remove();
    result.replaceChildren(verdict(own ? 'good' : 'mixed', h('p', {}, own ? 'Все знаки на месте.' : 'Верные знаки стоят в тексте.')), h('div', { class: 'reasons' }, reasons(slots)));
    solved(own);
  };
  const check = () => {
    const wrong = slots.filter((s) => s.value !== s.mark);
    if (!wrong.length) return finish(true);
    slip();
    failures += 1;
    slots.forEach((s) => s.node.classList.toggle('wrong', wrong.includes(s)));
    // Сначала только показываем места, правило — со второй попытки.
    return result.replaceChildren(verdict('mixed', h('p', {}, `Проверьте отмеченные места: ${wrong.length}.`), failures > 1 && reasons(wrong)));
  };
  const action = h('div', { class: 'actions' }, button('Проверить', check), button('Показать ответ', () => { slip(); finish(false); }, 'line'));
  return h('div', {}, context(task), text, action, result);
};

// Переписать с условиями. Условия проверяются, язык сравнивается с образцом.
const rewrite = (task, solved, slip) => {
  const key = `task:${task.id}`;
  const result = live();
  const model = () => h('p', {}, 'Один из вариантов: ', en(task.model, 'b'));
  // Подсказки по нарастающей: направление, начало фразы и только потом образец.
  const hints = [
    () => h('p', {}, task.hint),
    () => h('p', {}, 'Можно начать так: ', en(`${task.model.split(' ').slice(0, 3).join(' ')} …`, 'b')),
    () => { slip(); return model(); },
  ];
  const labels = ['Подсказка', 'Как начать', 'Показать образец'];
  let used = 0;
  const helpText = live();
  const help = button(labels[0], () => {
    helpText.replaceChildren(verdict('mixed', hints.slice(used === 2 ? 2 : 0, used + 1).map((f) => f())));
    used += 1;
    if (used < hints.length) help.textContent = labels[used]; else help.remove();
  }, 'line');
  const text = h('textarea', { rows: task.minWords ? 7 : 3, lang: 'en', spellcheck: 'false', 'aria-label': 'Ваш вариант', value: getDraft(key), oninput: (e) => setDraft(key, e.target.value) });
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
    text, h('div', { class: 'actions' }, button('Проверить', check), help), helpText, result);
};

export const types = { choose, multi, spot, sort, punctuate, rewrite };
