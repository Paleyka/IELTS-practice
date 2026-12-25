// Чистая логика проверки ответов: используется и сайтом, и scripts/validate.mjs.
export const countWords = (text) => (text.match(/\S+/g) ?? []).length;

export const normalize = (text) => text
  .toLowerCase()
  .replace(/[’‘`]/g, "'")
  .replace(/[.,!?;:"“”]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// "Rent {gives rise to} debt." -> { before, answer, after }
export const splitGap = (sentence) => {
  const [, before, answer, after] = sentence.match(/^(.*)\{(.+)\}(.*)$/);
  return { before, answer, after };
};

export const fillGap = (sentence) => sentence.replace(/[{}]/g, '');

const termPattern = (term) => {
  const [first, ...rest] = normalize(term).split(' ');
  // Короткое первое слово (a, be, to) не склоняем, иначе совпадёт лишнее.
  const head = first.length > 3 ? `${escapeRegExp(first.replace(/[ey]$/, ''))}\\w*` : escapeRegExp(first);
  return [head, ...rest.map(escapeRegExp)].join(' ');
};

export const termForms = (item) => [
  termPattern(item.term),
  ...[...(item.forms ?? []), ...item.examples.map(([, s]) => splitGap(s).answer)].map((f) => escapeRegExp(normalize(f))),
];

export const usesTerm = (text, item) => new RegExp(`\\b(${termForms(item).join('|')})\\b`).test(normalize(text));

// "[pollution|Pollution|почему] is..." -> [{ text }, { text, fix, why }, ...]
export const parseSpots = (text) => text.split(/(\[[^\]]+\])/).filter(Boolean).map((piece) => {
  if (piece[0] !== '[') return { text: piece };
  const [wrong, fix, why] = piece.slice(1, -1).split('|');
  return { text: wrong, fix, why };
});

const hasPhrase = (text, phrase) => ` ${text} `.includes(` ${normalize(phrase)} `);
// Глагол засчитываем и с окончаниями: tackle, tackles, tackled, tackling.
const hasForm = (text, phrase) => {
  const target = normalize(phrase);
  const pattern = target.endsWith('e') ? `${escapeRegExp(target.slice(0, -1))}(?:e|es|ed|ing)` : `${escapeRegExp(target)}(?:s|es|ed|ing)?`;
  return new RegExp(`(?:^| )${pattern}(?= |$)`).test(text);
};

// "high{,|почему} many" -> [{ text }, { mark, why }, { text }, ...]. Пустой знак — ловушка.
export const parseMarks = (text) => text.split(/(\{[,;]?\|[^}]+\})/).filter(Boolean).map((piece) => {
  if (piece[0] !== '{') return { text: piece };
  const [mark, why] = piece.slice(1, -1).split('|');
  return { mark, why };
});

// Проверяет только условия задания, а не грамматику целиком.
export const checkRewrite = (input, task) => {
  const text = normalize(input);
  const checks = task.must.map((group) => {
    const options = group.split('|');
    return { ok: options.some((o) => hasForm(text, o)), label: `использовать ${options.join(' или ')}` };
  });
  if (task.not.length) checks.push({ ok: !task.not.some((n) => hasPhrase(text, n)), label: `обойтись без ${task.not.join(', ')}` });
  // Знаки препинания смотрим в исходном тексте: normalize их убирает.
  for (const { re, label } of task.marks ?? []) checks.push({ ok: new RegExp(re, 'i').test(input.replace(/\s+/g, ' ').trim()), label });
  if (task.minWords) checks.push({ ok: countWords(input) >= task.minWords, label: `написать не меньше ${task.minWords} слов` });
  if (task.one) checks.push({ ok: !/[.!?]\s+\S/.test(input.trim()), label: 'уложиться в одно предложение' });
  return checks;
};

export const matchesAnswer = (input, answers) => answers.some((a) => normalize(a) === normalize(input));

// Начало ответа, которое уже совпадает с одним из образцов.
export const matchingStart = (input, answers) => {
  const words = normalize(input).split(' ');
  const best = Math.max(...answers.map((a) => {
    const target = normalize(a).split(' ');
    const at = words.findIndex((w, i) => w !== target[i]);
    return at < 0 ? words.length : at;
  }));
  return words.slice(0, best).join(' ');
};

// Неизменяемые части фразы-шаблона, например ["while i accept that", "i believe that"].
export const phraseParts = (item) => item.must ?? item.phrase.split('…').map(normalize).filter(Boolean);

export const usesPhrase = (text, item) => {
  const source = normalize(text);
  let from = 0;
  return phraseParts(item).every((part) => {
    const at = source.indexOf(part, from);
    from = at + part.length;
    return at >= 0;
  });
};

const personalGreeting = /^(dear|hi|hello)\s+(?!sir\b|madam\b|mr\b|mrs\b|ms\b|dr\b)\p{L}+/iu;
const greetings = {
  formal: /^dear sir or madam\b/i,
  'semi-formal': /^dear (mr|mrs|ms|miss|dr)\.?\s+\p{L}+/iu,
  informal: personalGreeting,
};

export const checkLetter = (text, tone, tones, minWords) => {
  const body = text.trim();
  const ending = normalize(body.slice(-160));
  const checks = [
    { ok: countWords(body) >= minWords, label: `Не меньше ${minWords} слов` },
    { ok: greetings[tone].test(body), label: `Приветствие подходит к тону: ${tones[tone].openings.join(' / ')}` },
    { ok: tones[tone].closings.some((c) => ending.includes(normalize(c))), label: `Прощание подходит к тону: ${tones[tone].closings.join(' / ')}` },
    { ok: body.split(/\n+/).filter((p) => p.trim()).length >= 5, label: 'Письмо разбито на абзацы' },
  ];
  if (tone !== 'informal') {
    const found = body.match(/\b\w+['’](?:m|re|ve|ll|d|t)\b/gi) ?? [];
    checks.push({ ok: !found.length, label: found.length ? `Есть сокращения: ${[...new Set(found)].join(', ')}` : 'Нет сокращений' });
  }
  return checks;
};
