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
export const getDraft = (id) => state.drafts?.[id] ?? '';
export const setDraft = (id, text) => {
  state.drafts = { ...state.drafts, [id]: text };
  save();
};
