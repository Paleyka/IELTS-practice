// Какая книга за какой раздел отвечает. Порядок = порядок на полке.
export const books = [
  { id: 'words', number: '01', cover: 'I’ve got too much aura now.', title: 'Лексика', about: 'Слова B2–C1, которые подходят почти к любой теме, и фразы, на которых держится эссе.', tabs: { gaps: 'Пропуски', list: 'Слова', phrases: 'Фразы', avoid: 'Штампы' } },
  { id: 'grammar', number: '02', cover: 'Proof That Dreams Come True.', title: 'Грамматика', about: 'Двенадцать конструкций для эссе: правило, частая ошибка и короткие упражнения.', tabs: {} },
  { id: 'ideas', number: '03', cover: 'Not Lucky, I’m Highly Skilled.', title: 'Мысль', about: 'Сократить длинную идею до одной фразы и развить короткую до целого абзаца.', tabs: { condense: 'Сжать', expand: 'Развить' } },
  { id: 'writing', number: '04', cover: 'The Main Character.', title: 'Письма и эссе', about: 'Полные задания Task 1 и Task 2 с таймером, счётчиком слов и проверкой оформления.', tabs: { letters: 'Письма', essays: 'Эссе', tone: 'Тон', phrases: 'Фразы для писем' } },
];
