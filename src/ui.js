// Small building blocks shared by every screen.
import { t, locale } from './i18n.js';
import { DESIGNS, artUrl } from './designs.js';
import { hostOf } from './url.js';

// Builds an element. Text always goes in as text, never as HTML, because card details come from strangers.
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false));
  return el;
}

const NS = 'http://www.w3.org/2000/svg';
export function svg(tag, attrs, ...kids) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...kids);
  return el;
}

const ICONS = {
  scan: 'M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M7.5 12h9',
  type: 'M4 20h4.2L19 9.2a2 2 0 0 0 0-2.8L17.6 5a2 2 0 0 0-2.8 0L4 15.8zM13.5 6.5l4 4',
  back: 'M15 5l-7 7 7 7',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zM9 14.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z',
  plus: 'M12 5v14M5 12h14',
  up: 'M12 19V6M6.5 11.5L12 6l5.5 5.5',
  close: 'M6 6l12 12M18 6L6 18',
  download: 'M12 4v11M7.5 10.8L12 15.3l4.5-4.5M5 19.5h14',
  phone: 'M8.6 4H5.8A1.8 1.8 0 0 0 4 5.9C4.6 13.500 10.500 19.400 18.100 20a1.800 1.800 0 0 0 1.900-1.800v-2.800l-4.300-1.700-1.900 2.100a13 13 0 0 1-5.600-5.600l2.100-1.900z',
  chat: 'M4 20l1.300-4A8 8 0 1 1 8.300 19zM9 10.500h6M9 13.500h4',
  mail: 'M4 6.500h16v11.500H4zM4 7l8 6 8-6',
  picture: 'M4 5h16v14H4zM4 16l5-5 4.500 4.500 2.500-2.500 4 4M15.500 9h.01',
  person: 'M12 11.500a3.700 3.700 0 1 0 0-7.400 3.700 3.700 0 0 0 0 7.400zM4.500 20c.6-3.700 3.600-5.800 7.500-5.800s6.900 2.100 7.500 5.800',
};
export const icon = name => svg('svg', { viewBox: '0 0 24 24', class: 'icon', 'aria-hidden': 'true' }, svg('path', { d: ICONS[name] }));

export const button = (label, onclick, { kind = 'plain', ic, ...rest } = {}) =>
  h('button', { type: 'button', class: `btn ${kind}`, onclick, ...rest }, ic && icon(ic), h('span', {}, label));

export const iconButton = (label, ic, onclick, rest) => h('button', { type: 'button', class: 'icon-btn', 'aria-label': label, onclick, ...rest }, icon(ic));

// A tiny stamp of the sea. By day the sun is up, and at night it sets and the moon rises.
export function skySwitch(label, on, onclick) {
  const rays = Array.from({ length: 16 }, (_, i) => {
    const a = i * Math.PI / 8, end = i % 2 ? 10 : 11.6;
    return `M${(21 + 8.4 * Math.cos(a)).toFixed(2)} ${(14.5 + 8.4 * Math.sin(a)).toFixed(2)}L${(21 + end * Math.cos(a)).toFixed(2)} ${(14.5 + end * Math.sin(a)).toFixed(2)}`;
  }).join('');
  const swell = y => `M-2 ${y}q5-2.600 10 0t10 0t10 0t10 0t10 0t10 0t10 0t10 0`;
  const star = (x, y, r) => `M${x} ${y - r}q0 ${r} ${r} ${r}q${-r} 0 ${-r} ${r}q0 ${-r} ${-r} ${-r}q${r} 0 ${r} ${-r}z`;
  return h('button', { type: 'button', class: 'sky', role: 'switch', 'aria-checked': String(on), 'aria-label': label, onclick },
    svg('svg', { viewBox: '0 0 72 36', 'aria-hidden': 'true' },
      svg('path', { class: 'stars', d: star(13, 12, 2.6) + star(25, 7.5, 1.8) + star(31, 17, 2) }),
      svg('g', { class: 'sun' }, svg('circle', { cx: 21, cy: 14.5, r: 6.2 }), svg('path', { d: rays })),
      svg('path', { class: 'moon', d: 'M53 5.500a8.600 8.600 0 1 0 7 12.600a7.200 7.200 0 0 1-7-12.600z' }),
      svg('path', { class: 'sea', d: `${swell(27.5)}V40H-2z` }),
      svg('path', { class: 'swell', d: swell(27.5) + swell(30.7) + swell(33.9) })));
}

export function installArt() {
  for (const id of Object.keys(DESIGNS)) {
    const { paper, text } = DESIGNS[id];
    const root = document.documentElement.style;
    root.setProperty(`--art-${id}`, artUrl(id));
    root.setProperty(`--paper-${id}`, paper);
    root.setProperty(`--text-${id}`, text);
  }
}

export const longDate = ms => new Date(ms).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' });

function postmark(ms) {
  const d = new Date(ms);
  const txt = (y, size, s) => { const el = svg('text', { x: 50, y, 'text-anchor': 'middle', 'font-size': size }); el.textContent = s; return el; };
  return svg('svg', { viewBox: '0 0 150 100', class: 'postmark', role: 'img', 'aria-label': t('met', { date: longDate(ms) }) },
    svg('circle', { cx: 50, cy: 50, r: 45, class: 'pad' }), svg('circle', { cx: 50, cy: 50, r: 38.500 }),
    svg('path', { d: [26, 42, 58, 74].map(y => `M${y === 26 || y === 74 ? 92 : 98} ${y}q9-7 18 0t18 0t18 0`).join('') }),
    txt(35, 14, d.toLocaleDateString(locale(), { month: 'short' }).toUpperCase()), txt(62, 31, d.getDate()), txt(78, 14, d.getFullYear()));
}

export function cardEl(card, { stamp } = {}) {
  const len = card.name.length;
  return h('div', { class: `card d-${card.design}${DESIGNS[card.design].serif ? ' serif' : ''}` },
    h('div', { class: 'card-top' },
      h('p', { class: `card-name${len > 34 ? ' xs' : len > 20 ? ' sm' : len > 16 ? ' md' : ''}` }, card.name),
      h('p', { class: 'card-title' }, card.title || ''),
      h('p', { class: 'card-brief' }, [card.title, card.company].filter(Boolean).join(', ') || card.remark || card.phone || hostOf(card.website || card.links[0] || ''))),
    h('p', { class: 'card-company' }, card.company || ''),
    stamp ? postmark(card.saved) : card.logo && h('img', { class: `card-logo${card.cutout ? ' cutout' : ''}`, src: card.logo, alt: '' }));
}

export function field(name, { label, value = '', hint, optional = true, onedit, ...attrs }) {
  const id = `f-${name}-${Math.random().toString(36).slice(2, 8)}`;
  const input = h(attrs.rows ? 'textarea' : 'input', { id, name, 'aria-describedby': `${id}-e ${id}-h`, ...attrs });
  input.value = value;
  const error = h('p', { class: 'error', id: `${id}-e`, role: 'alert' });
  input.addEventListener('input', () => { setError(''); onedit?.(input.value); });
  function setError(msg) { error.textContent = msg; input.toggleAttribute('aria-invalid', !!msg); if (msg) input.setAttribute('aria-invalid', 'true'); }
  const el = h('div', { class: 'field' }, h('label', { for: id }, label, optional && h('span', { class: 'opt' }, ` ${t('optional')}`)), input, error, hint && h('p', { class: 'hint', id: `${id}-h` }, hint));
  return { el, input, setError };
}

// A full-screen page over the current one. Closing it returns focus to where you were.
const openSheets = [];
let guarded = false;
// The phone's Back button closes the top page instead of leaving the app.
addEventListener('popstate', () => {
  guarded = false;
  const top = openSheets.at(-1);
  if (!top) { history.back(); return; }
  top.leave();
  if (openSheets.some(s => s.dialog.open)) { history.pushState(null, ''); guarded = true; }
});

export function sheet(title, build, { canLeave = () => true, onclose, cls = '', returnTo } = {}) {
  const from = document.activeElement;
  const key = returnTo || from?.dataset?.k;
  const heading = h('h1', { tabindex: '-1' }, title);
  const leave = () => { if (canLeave()) dialog.close(); };
  const dialog = h('dialog', { class: `sheet ${cls}`, 'aria-label': title },
    h('header', { class: 'bar' }, iconButton(t('back'), 'back', leave), heading),
    h('div', { class: 'sheet-body' }));
  dialog.addEventListener('cancel', e => { if (e.target === dialog && !canLeave()) e.preventDefault(); });
  dialog.addEventListener('close', e => { if (e.target !== dialog) return;
    openSheets.splice(openSheets.findIndex(s => s.dialog === dialog), 1);
    dialog.remove();
    onclose?.();
    // The page behind may have been redrawn, so look the button up again by its key.
    const again = key && document.querySelector(`#app [data-k="${CSS.escape(key)}"]`);
    (from?.isConnected && from !== document.body ? from : again || document.querySelector('#app .card-btn, #app .qr-btn, #app .btn'))?.focus({ preventScroll: true });
  });
  dialog.lastChild.append(...[build(dialog)].flat().filter(Boolean));
  document.body.append(dialog);
  dialog.showModal();
  openSheets.push({ dialog, leave });
  if (!guarded) { history.pushState(null, ''); guarded = true; }
  heading.focus();
  return dialog;
}

// Kept here because a closing dialog can take the box out of the page with it.
const box = document.getElementById('toast');
let toastTimer;
export function toast(message) {
  // Dialogs cover the page, so the message has to move into the top one to be seen and read aloud.
  ([...document.querySelectorAll('dialog[open]')].pop() || document.body).append(box);
  clearTimeout(toastTimer);
  // A short wait lets screen readers notice the box before its text changes.
  setTimeout(() => { box.textContent = message; box.classList.add('on'); }, 50);
  toastTimer = setTimeout(() => { box.classList.remove('on'); box.textContent = ''; document.body.append(box); }, 2500 + message.length * 45);
}

export async function giveFile(blob, name) {
  const file = new File([blob], name, { type: blob.type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; }
    catch (e) { if (e.name === 'AbortError') return false; }
  }
  const url = URL.createObjectURL(blob);
  h('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
  return true;
}
