// Какая книга за какой раздел отвечает. Расположение на лужайке задано в css/style.css.
export const books = [
  { id: 'words', number: '01', cover: 'I’ve got too much aura now.', title: 'Лексика', tabs: { gaps: 'Пропуски', list: 'Слова', phrases: 'Фразы', avoid: 'Штампы' } },
  { id: 'grammar', number: '02', cover: 'Proof That Dreams Come True.', title: 'Грамматика', tabs: {} },
  { id: 'ideas', number: '03', cover: 'Not Lucky, I’m Highly Skilled.', title: 'Мысль', tabs: { condense: 'Сжать', expand: 'Развить' } },
  { id: 'writing', number: '04', cover: 'The Main Character.', title: 'Письма и эссе', tabs: { letters: 'Письма', essays: 'Эссе', tone: 'Тон', phrases: 'Фразы для писем' } },
];
