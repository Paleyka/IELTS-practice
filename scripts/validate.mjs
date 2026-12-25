// Проверка базы: node scripts/validate.mjs
import { readFileSync } from 'node:fs';
import { countWords as words, parseSpots, parseMarks, checkRewrite, usesTerm, fillGap, matchesAnswer, usesPhrase, checkLetter } from '../js/check.js';

const load = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const topics = new Set(['animals', 'cities', 'crime', 'culture', 'economy', 'education', 'environment', 'health', 'media', 'society', 'technology', 'tourism', 'work']);
const errors = [];
const check = (ok, where, message) => { if (!ok) errors.push(`${where}: ${message}`); };

const uniqueIds = (name, items) => {
  const seen = new Set();
  for (const { id } of items) {
    check(id && !seen.has(id), `${name}/${id}`, 'пустой или повторяющийся id');
    seen.add(id);
  }
};
const required = (name, item, fields) => {
  for (const field of fields) check(item[field]?.length > 0, `${name}/${item.id}`, `нет поля ${field}`);
};
const level = (name, item) => check(['B2', 'C1'].includes(item.level), `${name}/${item.id}`, 'уровень не B2/C1');
const topic = (name, item, value) => check(topics.has(value), `${name}/${item.id}`, `неизвестная тема ${value}`);

const vocabulary = load('vocabulary');
uniqueIds('vocabulary', vocabulary.items);
for (const item of vocabulary.items) {
  const where = `vocabulary/${item.id}`;
  required('vocabulary', item, ['term', 'pos', 'ru', 'replaces', 'collocations', 'examples']);
  level('vocabulary', item);
  check(item.group in vocabulary.groups, where, 'неизвестная группа');
  // Слово должно работать минимум в двух разных темах.
  check(new Set(item.examples.map(([t]) => t)).size >= 2, where, 'нужны примеры из двух разных тем');
  for (const [t, sentence] of item.examples) {
    topic('vocabulary', item, t);
    check((sentence.match(/\{[^{}]+\}/g) ?? []).length === 1, where, 'в примере нужен ровно один {пропуск}');
    check(usesTerm(fillGap(sentence), item), where, 'сайт не узнаёт слово в своём же примере');
  }
}

const cliches = load('cliches');
uniqueIds('cliches', [...cliches.useful, ...cliches.avoid]);
for (const item of cliches.useful) {
  required('cliches', item, ['phrase', 'ru', 'example']);
  check(item.function in cliches.functions, `cliches/${item.id}`, 'неизвестная функция');
  check(usesPhrase(item.example, item), `cliches/${item.id}`, 'пример не проходит проверку сайта');
}
for (const item of cliches.avoid) required('cliches', item, ['phrase', 'why', 'better']);

const grammar = load('grammar');
uniqueIds('grammar', grammar.items);
for (const item of grammar.items) {
  required('grammar', item, ['title', 'pattern', 'why', 'rule', 'example', 'exercises']);
  level('grammar', item);
  check(item.mistake?.wrong && item.mistake?.right, `grammar/${item.id}`, 'нет разбора ошибки');
  for (const e of item.exercises) {
    const where = `grammar/${item.id}`;
    if (!e.must) { check(e.task && e.source && e.answers?.length, where, 'неполное упражнение'); continue; }
    check(e.task && e.hint && e.model, where, 'неполное открытое упражнение');
    for (const c of checkRewrite(e.model, e)) check(c.ok, where, `пример не выполняет условие: ${c.label}`);
  }
  check(item.exercises.some((e) => e.must), `grammar/${item.id}`, 'нет упражнения на своё предложение');
}

const condense = load('condense');
uniqueIds('condense', condense.items);
for (const item of condense.items) {
  const where = `condense/${item.id}`;
  required('condense', item, ['long', 'keyPoints', 'model', 'technique']);
  topic('condense', item, item.topic);
  for (const t of item.technique) check(t in condense.techniques, where, `неизвестный приём ${t}`);
  check(words(item.model) <= item.maxWords, where, `в образце ${words(item.model)} слов при лимите ${item.maxWords}`);
  check(words(item.long) >= item.maxWords * 2, where, 'исходный текст слишком короткий');
}

const expand = load('expand');
uniqueIds('expand', expand.items);
for (const item of expand.items) {
  required('expand', item, ['short', 'questions']);
  topic('expand', item, item.topic);
  for (const step of Object.keys(expand.steps)) check(item.model?.[step], `expand/${item.id}`, `нет шага ${step}`);
}

const prompts = load('prompts');
uniqueIds('prompts', prompts.items);
for (const item of prompts.items) {
  required('prompts', item, ['text']);
  topic('prompts', item, item.topic);
  check(item.type in prompts.types, `prompts/${item.id}`, 'неизвестный тип');
}

const letters = load('letters');
const toneOk = (item, tone) => check(tone in letters.tones, `letters/${item.id}`, `неизвестный тон ${tone}`);
uniqueIds('letters', [...letters.phrases, ...letters.toneShift, ...letters.prompts, ...letters.models]);
for (const item of letters.phrases) {
  required('letters', item, ['phrase', 'ru', 'example', 'tones']);
  check(item.function in letters.functions, `letters/${item.id}`, 'неизвестная функция');
  for (const tone of item.tones) toneOk(item, tone);
}
for (const item of letters.toneShift) {
  required('letters', item, ['source', 'model']);
  toneOk(item, item.from);
  toneOk(item, item.to);
}
for (const item of letters.prompts) {
  required('letters', item, ['situation']);
  toneOk(item, item.tone);
  check(item.purpose in letters.functions, `letters/${item.id}`, 'неизвестная цель');
  check(item.bullets?.length === 3, `letters/${item.id}`, 'нужно ровно три пункта');
}
for (const item of letters.models) {
  const where = `letters/${item.id}`;
  const prompt = letters.prompts.find((p) => p.id === item.prompt);
  check(prompt, where, 'нет такого задания');
  const count = words(item.paragraphs.join(' '));
  check(count >= letters.format.minWords, where, `в образце ${count} слов, нужно от ${letters.format.minWords}`);
  if (!prompt) continue;
  // Образец обязан проходить ту же проверку, что и письмо ученика.
  for (const c of checkLetter(item.paragraphs.join('\n\n'), prompt.tone, letters.tones, letters.format.minWords)) check(c.ok, where, c.label);
}

const tasks = load('tasks');
uniqueIds('tasks', tasks.items);
for (const task of tasks.items) {
  const where = `tasks/${task.id}`;
  const activity = tasks.activities[task.activity];
  check(activity, where, 'неизвестная тренировка');
  const right = (task.options ?? []).filter(([, ok]) => ok).length;
  const explained = (task.options ?? []).every(([text, , why]) => text && why);
  if (activity?.type === 'choose') check(right === 1 && explained, where, 'нужен один верный вариант и пояснение к каждому');
  if (activity?.type === 'multi') check(task.sample && right >= 2 && right < task.options.length && explained, where, 'нужны текст, верные и неверные пункты с пояснениями');
  if (activity?.type === 'spot') {
    const spots = parseSpots(task.text).filter((p) => p.fix);
    check(spots.length >= 2 && spots.every((p) => p.why), where, 'нужно хотя бы два места с пояснением');
  }
  if (activity?.type === 'punctuate') {
    const slots = parseMarks(task.text).filter((p) => p.why);
    check(slots.filter((s) => s.mark).length >= 2 && slots.some((s) => !s.mark), where, 'нужны хотя бы два знака и одна ловушка');
    check(!/[{}]/.test(parseMarks(task.text).map((p) => p.text ?? '').join('')), where, 'не разобран знак в тексте');
  }
  if (activity?.type === 'sort') check(task.buckets.every((_, i) => task.entries.some(([, b]) => b === i)) && task.entries.every(([, b]) => task.buckets[b]), where, 'группы и фразы не сходятся');
  if (activity?.type === 'rewrite') {
    check(task.hint, where, 'нет подсказки');
    for (const c of checkRewrite(task.model, task)) check(c.ok, where, `образец не выполняет условие: ${c.label}`);
    check(checkRewrite(task.source, task).some((c) => !c.ok), where, 'исходная фраза уже выполняет условия');
  }
}
for (const [id, a] of Object.entries(tasks.activities)) check([1, 2, 3].includes(a.stage), `tasks/${id}`, 'не указан этап');
for (const id of Object.keys(tasks.activities)) check(tasks.items.some((t) => t.activity === id), `tasks/${id}`, 'нет заданий');

const punctuation = load('punctuation');
uniqueIds('punctuation', punctuation.items);
for (const item of punctuation.items) {
  required('punctuation', item, ['title', 'rule', 'right', 'wrong']);
  check(item.group in punctuation.groups, `punctuation/${item.id}`, 'неизвестная группа');
  check(!item.drill || item.drill in tasks.activities, `punctuation/${item.id}`, 'нет такой тренировки');
}

const c1 = vocabulary.items.filter((i) => i.level === 'C1').length;
console.log(`Интерактивные задания: ${tasks.items.length}, тренировок: ${Object.keys(tasks.activities).length}
Лексика: ${vocabulary.items.length} (B2 ${vocabulary.items.length - c1}, C1 ${c1})
Клише: ${cliches.useful.length} полезных, ${cliches.avoid.length} нежелательных
Грамматика: темы — ${grammar.items.length}, упражнения — ${grammar.items.flatMap((i) => i.exercises).length}
Пунктуация: карточки — ${punctuation.items.length}
Сжатие: ${condense.items.length}
Развитие: ${expand.items.length}
Темы эссе: ${prompts.items.length}
Письма: фразы — ${letters.phrases.length}, смена тона — ${letters.toneShift.length}, задания — ${letters.prompts.length}, образцы — ${letters.models.map((m) => `${words(m.paragraphs.join(' '))} слов`).join(', ')}`);
if (errors.length) {
  console.error(`\nОшибки (${errors.length}):\n${errors.join('\n')}`);
  process.exit(1);
}
console.log('Ошибок нет');
