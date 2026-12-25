// Прогресс и черновики живут только в этом браузере.
const KEY = 'ielts-writing';
let state = {};
try { state = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* хранилище недоступно или повреждено */ }

const save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* работаем без сохранения */ }
};

export const isDone = (id) => Boolean(state.done?.[id]);
export const setDone = (id, value = true) => {
  state.done = { ...state.done, [id]: value };
  save();
};
// Повторение: ошибка возвращает задание завтра, верные ответы отодвигают его на 3 и 7 дней, потом оно уходит.
const STEPS = [1, 3, 7];
const inDays = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d.getTime(); };
export const isDue = (id) => state.review?.[id]?.due <= Date.now();
export const schedule = (id, clean) => {
  const review = { ...state.review };
  if (!clean) review[id] = { step: 0, due: inDays(STEPS[0]) };
  else if (isDue(id)) {
    const step = review[id].step + 1;
    if (step < STEPS.length) review[id] = { step, due: inDays(STEPS[step]) };
    else delete review[id];
  }
  state.review = review;
  save();
};
export const getDraft = (id) => state.drafts?.[id] ?? '';
export const setDraft = (id, text) => {
  state.drafts = { ...state.drafts, [id]: text };
  save();
};
