// h('p', { class: 'note' }, 'текст', узел) — вставляет текст безопасно, без innerHTML.
export const h = (tag, props, ...children) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'value') node.value = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  return node;
};

export const en = (text, tag = 'span', props = {}) => h(tag, { lang: 'en', ...props }, text);
export const button = (label, onclick, kind = 'solid') => h('button', { type: 'button', class: `btn btn-${kind}`, onclick }, label);
