import { h, en, button, link, verdict, picker } from './dom.js';
import { countWords, fillGap, usesTerm, matchesAnswer, matchingStart, checkRewrite, usesPhrase, checkLetter } from './check.js';
import { isDone, setDone, getDraft, setDraft } from './store.js';

const plural = (n, one, few, many) => {
  const d = n % 10;
  const t = n % 100;
  if (d === 1 && t !== 11) return `${n} ${one}`;
  return d >= 2 && d <= 4 && (t < 12 || t > 14) ? `${n} ${few}` : `${n} ${many}`;
};
const wordsLabel = (n) => plural(n, 'слово', 'слова', 'слов');
const area = (label, props) => h('textarea', { lang: 'en', spellcheck: 'false', autocapitalize: 'sentences', 'aria-label': label, ...props });

const wordFacts = (item) => h('div', { class: 'facts' },
  h('p', {}, 'Сочетается: ', en(item.collocations.join(', '), 'b')),
  h('p', {}, 'Вместо: ', en(item.replaces.join(', '))),
  item.note && h('p', { class: 'note' }, item.note));

/* Справочники и тренировка фраз */
const filtered = (groups, items, key, render) => {
  const list = h('div', { class: 'entries' });
  const draw = (group) => list.replaceChildren(...items.filter((i) => !group || i[key] === group).map(render));
  const select = h('select', { onchange: (e) => draw(e.target.value) },
    h('option', { value: '' }, `Все (${items.length})`),
    Object.entries(groups).map(([id, title]) => h('option', { value: id }, title)));
  draw('');
  return h('section', {}, h('label', { class: 'filter' }, 'Показать ', select), list);
};

const wordList = ({ vocabulary }) => filtered(vocabulary.groups, vocabulary.items, 'group', (item) =>
  h('details', { class: 'entry' },
    h('summary', {}, en(item.term, 'b'), h('span', {}, item.ru), h('small', {}, item.level)),
    wordFacts(item),
    h('ul', {}, item.examples.map(([, s]) => en(fillGap(s), 'li')))));

const phraseTrainer = ({ cliches }) => filtered(cliches.functions, cliches.useful, 'function', (item) => {
  const id = `phrase:${item.id}`;
  const text = area('Ваше предложение', { rows: 2, placeholder: 'Напишите своё предложение с этой фразой', value: getDraft(id), oninput: (e) => setDraft(id, e.target.value) });
  const result = h('div', { 'aria-live': 'polite' });
  const mark = h('small', {}, isDone(id) ? 'Готово' : '');
  const check = () => {
    const example = h('p', {}, 'Пример: ', en(item.example));
    if (!text.value.trim()) return text.focus();
    const used = usesPhrase(text.value, item);
    const own = countWords(text.value) >= 6;
    if (used && own) { setDone(id); mark.textContent = 'Готово'; }
    return result.replaceChildren(used && own
      ? verdict('good', h('p', {}, 'Фраза на месте. Сравните грамматику с примером.'), example)
      : verdict('mixed', h('p', {}, used ? 'Фраза на месте, но мысль слишком короткая. Допишите её.' : 'Фраза использована не полностью. Проверьте порядок слов и написание.'), example));
  };
  return h('details', { class: 'entry' },
    h('summary', {}, en(item.phrase, 'b'), h('span', {}, item.ru), mark),
    item.note && h('p', { class: 'note' }, item.note),
    text, h('div', { class: 'actions' }, button('Проверить фразу', check)), result);
});

const avoidList = ({ cliches }) => h('section', {},
  h('p', { class: 'lead' }, 'Эти фразы заучивают чаще всего, поэтому эссе с ними звучит шаблонно. Рядом то, чем их заменить.'),
  h('dl', { class: 'avoid' }, cliches.avoid.map((item) => h('div', {},
    h('dt', {}, en(item.phrase, 's')),
    h('dd', {}, item.why),
    h('dd', { class: 'better' }, item.better)))));

/* Правила */
const grammarList = ({ grammar }) => h('ol', { class: 'toc' }, grammar.items.map((item) => {
  const done = item.exercises.filter((_, i) => isDone(`grammar:${item.id}:${i}`)).length;
  return h('li', {}, link(`#grammar-rules-${item.id}`, [h('b', {}, item.title), h('span', {}, item.why), h('small', {}, `${done} из ${item.exercises.length}`)].reduce((f, n) => (f.append(n), f), document.createDocumentFragment())));
}));

// Своё предложение на правило: проверяются только условия.
const openExercise = (item, task, i) => {
  const id = `grammar:${item.id}:${i}`;
  const text = area('Ваше предложение', { rows: 2, value: getDraft(id), oninput: (e) => setDraft(id, e.target.value) });
  const result = h('div', { 'aria-live': 'polite' });
  const check = () => {
    if (!text.value.trim()) return text.focus();
    const failed = checkRewrite(text.value, task).filter((c) => !c.ok).map((c) => c.label);
    if (countWords(text.value) < 5) failed.push('написать полное предложение');
    if (failed.length) return result.replaceChildren(verdict('mixed', `Осталось: ${failed.join('; ')}.`));
    setDone(id);
    return result.replaceChildren(verdict('good', h('p', {}, 'Конструкция на месте. Сравните грамматику с примером.'), h('p', {}, 'Пример: ', en(task.model, 'b'))));
  };
  return h('li', {}, h('p', { class: 'hint' }, 'Своё предложение'), h('p', { class: 'sentence small' }, task.task), text,
    h('div', { class: 'actions' }, button('Проверить', check), button('Подсказка', () => result.replaceChildren(verdict('mixed', task.hint)), 'line')), result);
};

const exercise = (item, task, i) => {
  if (task.must) return openExercise(item, task, i);
  const id = `grammar:${item.id}:${i}`;
  const text = area('Ваш вариант', { rows: 2, value: getDraft(id), oninput: (e) => setDraft(id, e.target.value) });
  const result = h('div', { 'aria-live': 'polite' });
  const answers = () => h('p', {}, 'Образец: ', task.answers.map((a, n) => [n > 0 && ' / ', en(a, 'b')]));
  let tries = 0;
  const check = () => {
    if (!text.value.trim()) return text.focus();
    const ok = matchesAnswer(text.value, task.answers);
    if (ok) setDone(id);
    tries += 1;
    // С первой попытки ответ не открываем: показываем, докуда всё верно, и схему.
    if (!ok && tries === 1) {
      const start = matchingStart(text.value, task.answers);
      return result.replaceChildren(verdict('mixed',
        h('p', {}, start ? ['Начало совпадает с образцом: ', en(start, 'b'), '. Проверьте, что идёт дальше.'] : 'С образцом расходится уже первое слово.'),
        h('p', {}, 'Схема: ', h('b', {}, item.pattern)), h('p', {}, 'Попробуйте ещё раз, потом покажем образец.')));
    }
    return result.replaceChildren(ok
      ? verdict('good', 'Верно.')
      : verdict('mixed', h('p', {}, 'Отличается от образца. Это не обязательно ошибка: сравните конструкцию.'), answers(), button('Мой вариант тоже верный', () => { setDone(id); result.replaceChildren(verdict('good', 'Засчитано.')); }, 'line')));
  };
  return h('li', {},
    h('p', { class: 'hint' }, task.task),
    en(task.source, 'p', { class: 'sentence small' }),
    text, h('div', { class: 'actions' }, button('Проверить', check)), result);
};

const grammarTopic = (data, id) => {
  const items = data.grammar.items;
  const index = items.findIndex((i) => i.id === id);
  if (index < 0) return grammarList(data);
  const item = items[index];
  const next = items[index + 1];
  return h('article', {},
    h('h2', {}, item.title),
    h('p', { class: 'lead' }, item.why),
    h('p', { class: 'pattern' }, item.pattern),
    h('p', {}, item.rule),
    en(item.example, 'p', { class: 'sentence small' }),
    h('div', { class: 'compare' }, h('p', {}, 'Ошибка: ', en(item.mistake.wrong, 's')), h('p', {}, 'Правильно: ', en(item.mistake.right, 'b'))),
    h('h3', {}, 'Упражнения'),
    h('ol', { class: 'exercises' }, item.exercises.map((task, i) => exercise(item, task, i))),
    next && link(`#grammar-rules-${next.id}`, `Дальше: ${next.title} →`, { class: 'next-link' }));
};

/* Пунктуация: карточки */
const showMarks = (text, tag) => en(text.split(/([,;:’])/).map((p, i) => (i % 2 ? h('mark', {}, p) : p)), tag);

const punctuation = ({ punctuation: data, tasks }) => h('section', {},
  h('p', { class: 'lead' }, 'Прочитайте карточку, найдите знак в примере и сразу попробуйте на практике.'),
  Object.entries(data.groups).map(([group, title]) => h('div', { class: 'stage' }, h('h2', {}, title),
    h('div', { class: 'rule-cards' }, data.items.filter((i) => i.group === group).map((item) => h('article', { class: 'rule-card' },
      h('h3', {}, item.title), h('p', {}, item.rule),
      h('p', { class: 'yes' }, h('small', {}, 'Верно'), showMarks(item.right, 'b')),
      h('p', { class: 'no' }, h('small', {}, 'Ошибка'), showMarks(item.wrong, 'span')),
      item.drill && link(`#grammar-${item.drill}`, `${tasks.activities[item.drill].title} →`, { class: 'next-link' })))))),
  h('p', {}, 'Подробнее о who, which и that: ', link('#grammar-rules-relative-clauses', 'правило и упражнения')));

/* Сжать и развить */
const condense = ({ condense: data }, id) => {
  const { item, nav, next } = picker('#ideas-condense', data.items, id, (i) => `condense:${i.id}`, (i) => i.keyPoints[0]);
  const key = `condense:${item.id}`;
  const counter = h('p', { class: 'counter', 'aria-live': 'polite' });
  const result = h('div', { 'aria-live': 'polite' });
  const text = area('Короткая версия', { rows: 3, value: getDraft(key) });
  const count = () => {
    const n = countWords(text.value);
    counter.textContent = `${n} из ${item.maxWords} слов`;
    counter.classList.toggle('over', n > item.maxWords);
  };
  text.addEventListener('input', () => { setDraft(key, text.value); count(); });
  count();
  const compare = () => {
    const n = countWords(text.value);
    if (!n) return text.focus();
    if (n > item.maxWords) return result.replaceChildren(verdict('mixed', `Нужно убрать ещё ${wordsLabel(n - item.maxWords)}.`));
    setDone(key);
    return result.replaceChildren(verdict('good',
      h('p', {}, 'В лимит уложились. Отметьте, что из смысла сохранилось:'),
      h('div', { class: 'checks' }, item.keyPoints.map((p) => h('label', {}, h('input', { type: 'checkbox' }), ' ', p))),
      h('p', {}, 'Образец: ', en(item.model, 'b')),
      link(`#ideas-condense-${next.id}`, 'Следующее задание →', { class: 'next-link' })));
  };
  return h('section', {}, nav,
    h('p', { class: 'hint' }, `Передайте мысль одним предложением, не длиннее ${item.maxWords} слов.`),
    en(item.long, 'blockquote'),
    text, counter,
    h('div', { class: 'actions' }, button('Сравнить с образцом', compare),
      button('Подсказать приём', () => result.replaceChildren(verdict('mixed', `${item.technique.map((t) => data.techniques[t]).join('. ')}.`)), 'line')),
    result);
};

const expand = ({ expand: data }, id) => {
  const { item, nav, next } = picker('#ideas-expand', data.items, id, (i) => `expand:${i.id}`, (i) => i.short);
  const steps = Object.entries(data.steps);
  const result = h('div', { 'aria-live': 'polite' });
  const fields = steps.map(([step, title], i) => {
    const key = `expand:${item.id}:${step}`;
    return { step, node: area(title, { rows: 2, value: getDraft(key), oninput: (e) => setDraft(key, e.target.value) }), title, question: i ? item.questions[i - 1] : 'Сформулируйте исходную мысль точнее.' };
  });
  const compare = () => {
    const empty = fields.find((f) => !f.node.value.trim());
    if (empty) {
      result.replaceChildren(verdict('mixed', 'Заполните все четыре шага, тогда получится полный абзац.'));
      return empty.node.focus();
    }
    setDone(`expand:${item.id}`);
    return result.replaceChildren(verdict('good',
      h('h3', {}, 'Ваш абзац'), en(fields.map((f) => f.node.value.trim()).join(' '), 'p'),
      h('h3', {}, 'Образец'), en(steps.map(([s]) => item.model[s]).join(' '), 'p'),
      link(`#ideas-expand-${next.id}`, 'Следующая мысль →', { class: 'next-link' })));
  };
  return h('section', {}, nav,
    h('p', { class: 'hint' }, 'Разверните эту мысль в абзац, по одному предложению на шаг.'),
    en(item.short, 'p', { class: 'sentence' }),
    fields.map((f) => h('div', { class: 'step' }, h('p', {}, h('b', {}, f.title)), h('p', { class: 'question' }, f.question), f.node)),
    h('div', { class: 'actions' }, button('Собрать абзац', compare)),
    result);
};

/* Письма и эссе целиком */
const timer = (minutes) => {
  let left = minutes * 60;
  let handle = null;
  const clock = h('span', { class: 'clock', role: 'timer' });
  const draw = () => { clock.textContent = left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Время вышло'; };
  const toggle = button('Запустить таймер', () => {
    if (handle) { clearInterval(handle); handle = null; toggle.textContent = 'Продолжить'; return; }
    if (left <= 0) left = minutes * 60;
    // Считаем по часам: в фоновой вкладке интервалы срабатывают реже.
    const end = Date.now() + left * 1000;
    toggle.textContent = 'Пауза';
    handle = setInterval(() => {
      if (!clock.isConnected) return clearInterval(handle);
      left = Math.max(0, Math.round((end - Date.now()) / 1000));
      draw();
      if (!left) { clearInterval(handle); handle = null; toggle.textContent = 'Начать заново'; }
      return undefined;
    }, 250);
  }, 'line');
  draw();
  return h('div', { class: 'timer' }, clock, toggle);
};

// План пишется до текста и сохраняется отдельно от него.
const planner = (key, steps) => h('details', { class: 'entry plan', open: !getDraft(key) },
  h('summary', {}, h('b', {}, 'Сначала план'), h('span', {}, 'Пять минут, ключевыми словами')),
  steps.map(([id, label]) => h('label', {}, label, h('input', { type: 'text', lang: 'en', autocomplete: 'off', value: getDraft(`${key}:plan:${id}`), oninput: (e) => setDraft(`${key}:plan:${id}`, e.target.value) }))));

const revision = (questions) => h('div', {}, h('p', {}, 'Перечитайте текст четыре раза, каждый раз с одним вопросом:'),
  h('div', { class: 'checks' }, questions.map(([name, question]) => h('label', {}, h('input', { type: 'checkbox' }), ' ', en(name, 'b'), `: ${question}`))));

const editor = ({ key, minutes, minWords, task, plan, onCheck, extra }) => {
  const text = area('Ваш текст', { rows: 16, class: 'sheet', value: getDraft(key) });
  const counter = h('p', { class: 'counter' });
  const count = () => { counter.textContent = `${wordsLabel(countWords(text.value))}, нужно от ${minWords}`; };
  text.addEventListener('input', () => { setDraft(key, text.value); count(); });
  count();
  const result = h('div', { 'aria-live': 'polite' });
  const check = () => {
    if (!text.value.trim()) return text.focus();
    if (countWords(text.value) >= minWords) setDone(key);
    return result.replaceChildren(onCheck(text.value));
  };
  return h('section', {}, task, timer(minutes), planner(key, plan), text, counter,
    h('div', { class: 'actions' }, button('Проверить', check)), result, extra);
};

const checklist = (checks) => h('ul', { class: 'checklist' }, checks.map((c) => h('li', { class: c.ok ? 'yes' : 'no' }, h('span', {}, c.ok ? 'Есть: ' : 'Поправить: '), c.label)));

const letters = ({ letters: data }, id) => {
  const { item, nav } = picker('#writing-letters', data.prompts, id, (i) => `letter:${i.id}`, (i) => data.functions[i.purpose]);
  const tone = data.tones[item.tone];
  const model = data.models.find((m) => m.prompt === item.id);
  const phrases = data.phrases.filter((p) => p.tones.includes(item.tone) && ['open', item.purpose, 'close'].includes(p.function));
  return h('div', {}, nav, editor({
    key: `letter:${item.id}`, minutes: data.format.minutes, minWords: data.format.minWords,
    task: h('div', { class: 'task' },
      en(item.situation, 'p', { class: 'sentence small' }),
      h('ul', { lang: 'en' }, item.bullets.map((b) => h('li', {}, b))),
      h('p', { class: 'hint' }, `Тон: ${tone.title.toLowerCase()}`)),
    plan: item.bullets.map((b, i) => [i, en(b)]),
    onCheck: (text) => verdict('plain',
      checklist(checkLetter(text, item.tone, data.tones, data.format.minWords)),
      revision([
        ['Task Achievement', `раскрыты ли все три пункта: ${item.bullets.join('; ')}?`],
        ['Coherence and Cohesion', 'понятна ли цель с первых строк и отведён ли каждому пункту свой абзац?'],
        ['Lexical Resource', 'одинаков ли тон от приветствия до подписи?'],
        ['Grammatical Range and Accuracy', 'верны ли артикли, времена и предлоги?'],
      ])),
    extra: h('div', { class: 'extras' },
      h('details', { class: 'entry' }, h('summary', {}, h('b', {}, 'Полезные фразы')), h('ul', {}, phrases.map((p) => h('li', {}, en(p.phrase, 'b'), ` ${p.ru}`)))),
      model && h('details', { class: 'entry' }, h('summary', {}, h('b', {}, 'Образец письма')), h('div', { lang: 'en', class: 'letter' }, model.paragraphs.map((p) => h('p', {}, p))))),
  }));
};

const essays = ({ prompts, vocabulary, cliches }, id) => {
  const { item, nav } = picker('#writing-essays', prompts.items, id, (i) => `essay:${i.id}`, (i) => prompts.types[i.type]);
  return h('div', {}, nav, editor({
    key: `essay:${item.id}`, minutes: 40, minWords: 250,
    task: h('div', { class: 'task' }, en(item.text, 'p', { class: 'sentence small' }), h('p', { class: 'hint' }, 'Тип: ', en(prompts.types[item.type]))),
    plan: [['position', 'Мой ответ на вопрос'], ['idea1', 'Первая мысль'], ['support1', 'Чем докажу'], ['idea2', 'Вторая мысль'], ['support2', 'Чем докажу']],
    onCheck: (text) => {
      const words = vocabulary.items.filter((w) => usesTerm(text, w));
      const phrases = cliches.useful.filter((p) => usesPhrase(text, p));
      const paragraphs = text.split(/\n+/).filter((p) => p.trim()).length;
      const names = (list, field) => (list.length ? en(list.map((x) => x[field]).join(', '), 'b') : 'пока ничего');
      return verdict('plain',
        checklist([{ ok: countWords(text) >= 250, label: 'Не меньше 250 слов' }, { ok: paragraphs >= 4, label: 'Четыре абзаца: вступление, два основных, вывод' }]),
        h('p', {}, 'Слова из базы: ', names(words, 'term')),
        h('p', {}, 'Фразы из базы: ', names(phrases, 'phrase')),
        revision([
          ['Task Response', 'есть ли прямой ответ на каждую часть вопроса и видна ли позиция?'],
          ['Coherence and Cohesion', 'одна ли мысль в каждом абзаце и понятно ли, как абзацы связаны?'],
          ['Lexical Resource', 'не повторяются ли слова из задания и нет ли штампов?'],
          ['Grammatical Range and Accuracy', 'есть ли сложные предложения и верны ли артикли и согласование?'],
        ]),
        h('p', { class: 'note' }, 'Проверяются только объём, абзацы и слова из базы. Грамматику и логику аргументов сайт не оценивает.'));
    },
  }));
};

const tone = ({ letters: data }) => h('section', {},
  h('ul', {}, data.format.rules.map((r) => h('li', {}, r))),
  Object.values(data.tones).map((t) => h('details', { class: 'entry' },
    h('summary', {}, h('b', {}, t.title), h('span', {}, t.when)),
    h('p', {}, 'Начать: ', en(t.openings.join(' / '), 'b')), h('p', {}, 'Закончить: ', en(t.closings.join(' / '), 'b')),
    h('ul', {}, t.features.map((f) => h('li', {}, f))))),
  h('h2', {}, 'Смените тон'),
  h('ol', { class: 'exercises' }, data.toneShift.map((item) => {
    const key = `tone:${item.id}`;
    const text = area('Ваш вариант', { rows: 2, value: getDraft(key), oninput: (e) => setDraft(key, e.target.value) });
    const result = h('div', { 'aria-live': 'polite' });
    return h('li', {},
      h('p', { class: 'hint' }, `Перепишите: ${data.tones[item.to].title.toLowerCase()} тон`),
      en(item.source, 'p', { class: 'sentence small' }), text,
      h('div', { class: 'actions' }, button('Сравнить с образцом', () => {
        if (!text.value.trim()) return text.focus();
        setDone(key);
        return result.replaceChildren(verdict('good', 'Образец: ', en(item.model, 'b')));
      })), result);
  })));

const letterPhrases = ({ letters: data }) => filtered(data.functions, data.phrases, 'function', (item) =>
  h('details', { class: 'entry' },
    h('summary', {}, en(item.phrase, 'b'), h('span', {}, item.ru)),
    h('p', {}, 'Тон: ', item.tones.map((t) => data.tones[t].title.toLowerCase()).join(', ')),
    en(item.example, 'p'), item.note && h('p', { class: 'note' }, item.note)));

// Экраны, которые не строятся из data/tasks.json. ids нужны для прогресса.
export const screens = {
  words: {
    phrases: { title: 'Фразы в деле', about: 'Написать свои предложения с фразами, на которых держится эссе', stage: 3, view: phraseTrainer, ids: (d) => d.cliches.useful.map((i) => `phrase:${i.id}`) },
    list: { title: 'Словарь', about: '65 слов B2–C1 с сочетаниями и примерами', view: wordList, reference: true },
    avoid: { title: 'Чем заменить штампы', about: 'Восемь фраз, которые лучше забыть', view: avoidList, reference: true },
  },
  grammar: {
    punctuation: { title: 'Карточки с правилами', about: 'Запятая, точка с запятой, relative clauses: коротко и с примерами', group: 'Пунктуация', view: punctuation },
    rules: { title: 'Конструкции для эссе', about: 'Двенадцать тем: правило, ошибка, четыре упражнения', stage: 2, view: grammarTopic, ids: (d) => d.grammar.items.flatMap((i) => i.exercises.map((_, n) => `grammar:${i.id}:${n}`)) },
  },
  ideas: {
    condense: { title: 'Сжать мысль', about: 'Передать длинный текст одним коротким предложением', view: condense, ids: (d) => d.condense.items.map((i) => `condense:${i.id}`) },
    expand: { title: 'Развить мысль', about: 'Вырастить из короткой фразы целый абзац', view: expand, ids: (d) => d.expand.items.map((i) => `expand:${i.id}`) },
  },
  writing: {
    tone: { title: 'Сменить тон', about: 'Переписать фразу для другого адресата', stage: 2, view: tone, ids: (d) => d.letters.toneShift.map((i) => `tone:${i.id}`) },
    letters: { title: 'Письмо целиком', about: 'Task 1: план, 20 минут, проверка', stage: 3, view: letters, ids: (d) => d.letters.prompts.map((i) => `letter:${i.id}`) },
    essays: { title: 'Эссе целиком', about: 'Task 2: план, 40 минут, проверка', stage: 3, view: essays, ids: (d) => d.prompts.items.map((i) => `essay:${i.id}`) },
    phrases: { title: 'Фразы для писем', about: '26 фраз по целям и тону', view: letterPhrases, reference: true },
  },
};
