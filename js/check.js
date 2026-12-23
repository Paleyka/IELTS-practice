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

// exact — верно; form — слово верное, форма нет; wrong — другое слово.
export const checkGap = (input, sentence, item) => {
  if (normalize(input) === normalize(splitGap(sentence).answer)) return 'exact';
  return new RegExp(`^(${termForms(item).join('|')})$`).test(normalize(input)) ? 'form' : 'wrong';
};

export const matchesAnswer = (input, answers) => answers.some((a) => normalize(a) === normalize(input));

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
