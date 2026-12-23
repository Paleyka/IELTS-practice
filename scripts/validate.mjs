// Проверка базы: node scripts/validate.mjs
import { readFileSync } from 'node:fs';

const load = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const topics = new Set(['animals', 'cities', 'crime', 'culture', 'economy', 'education', 'environment', 'health', 'media', 'society', 'technology', 'tourism', 'work']);
const errors = [];
const check = (ok, where, message) => { if (!ok) errors.push(`${where}: ${message}`); };
const words = (text) => text.trim().split(/\s+/).length;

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
  }
}

const cliches = load('cliches');
uniqueIds('cliches', [...cliches.useful, ...cliches.avoid]);
for (const item of cliches.useful) {
  required('cliches', item, ['phrase', 'ru', 'example']);
  check(item.function in cliches.functions, `cliches/${item.id}`, 'неизвестная функция');
}
for (const item of cliches.avoid) required('cliches', item, ['phrase', 'why', 'better']);

const grammar = load('grammar');
uniqueIds('grammar', grammar.items);
for (const item of grammar.items) {
  required('grammar', item, ['title', 'pattern', 'why', 'rule', 'example', 'exercises']);
  level('grammar', item);
  check(item.mistake?.wrong && item.mistake?.right, `grammar/${item.id}`, 'нет разбора ошибки');
  for (const e of item.exercises) check(e.task && e.source && e.answers?.length, `grammar/${item.id}`, 'неполное упражнение');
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

const c1 = vocabulary.items.filter((i) => i.level === 'C1').length;
console.log(`Лексика: ${vocabulary.items.length} (B2 ${vocabulary.items.length - c1}, C1 ${c1})
Клише: ${cliches.useful.length} полезных, ${cliches.avoid.length} нежелательных
Грамматика: темы — ${grammar.items.length}, упражнения — ${grammar.items.flatMap((i) => i.exercises).length}
Сжатие: ${condense.items.length}
Развитие: ${expand.items.length}
Темы эссе: ${prompts.items.length}`);
if (errors.length) {
  console.error(`\nОшибки (${errors.length}):\n${errors.join('\n')}`);
  process.exit(1);
}
console.log('Ошибок нет');
