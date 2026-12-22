// Everything lives in this phone's browser storage. Nothing is sent anywhere.
import { FIELDS, MAX_LINKS, cleanUrl } from './contact.js';
import { DESIGN_IDS, designFor } from './designs.js';

const KEY = 'hulur';
export const REMIND_AFTER = 10;
const LIMIT = { remark: 1000, website: 300 };

const str = (v, max = 120) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const time = v => (Number.isFinite(v) && v > 0 && v < 8.64e15 ? v : Date.now());
const newId = () => crypto.randomUUID?.() || [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');

// Every card passes through here, whether typed, scanned or read from a backup file.
export function cleanCard(c = {}) {
  const card = { id: str(c.id, 64) || newId() };
  for (const f of FIELDS) card[f] = str(c[f], LIMIT[f]);
  card.website = cleanUrl(card.website);
  card.links = (Array.isArray(c.links) ? c.links : []).map(u => cleanUrl(str(u, 300))).filter(Boolean).slice(0, MAX_LINKS);
  card.remark = str(c.remark, LIMIT.remark);
  card.logo = /^data:image\/(png|jpeg|webp);base64,[\w+/=]+$/.test(c.logo) && c.logo.length < 400_000 ? c.logo : '';
  card.cutout = !!card.logo && c.cutout === true;
  card.design = DESIGN_IDS.includes(c.design) ? c.design : designFor(card.name);
  card.saved = time(c.saved);
  card.updated = time(c.updated);
  return card;
}

const cards = list => (Array.isArray(list) ? list : []).filter(c => c && typeof c === 'object').map(cleanCard).filter(c => c.name);

function clean(d) {
  return {
    v: 1,
    lang: d.lang === 'ms' || d.lang === 'en' ? d.lang : '',
    theme: d.theme === 'dark' || d.theme === 'light' ? d.theme : '',
    sinceBackup: Number.isInteger(d.sinceBackup) && d.sinceBackup > 0 ? d.sinceBackup : 0,
    mine: cards(d.mine),
    people: cards(d.people),
  };
}

export function load(storage) {
  let raw;
  // Some browsers block storage completely. The app still opens, and saving explains the problem.
  try { storage ||= localStorage; raw = storage.getItem(KEY); } catch { return clean({}); }
  if (!raw) return clean({});
  try {
    return clean(JSON.parse(raw));
  } catch {
    // Keep the unreadable copy so the next save cannot wipe it out.
    storage.setItem(KEY + '-damaged', raw);
    return { ...clean({}), damaged: true };
  }
}

// shortcut: browser storage holds about 5 MB, roughly 10,000 cards. Move to IndexedDB if photos of other people are added.
export function save(state, storage = localStorage) {
  storage.setItem(KEY, JSON.stringify(state));
}

export function upsert(list, card) {
  const next = cleanCard({ ...card, updated: Date.now() });
  const i = list.findIndex(c => c.id === next.id);
  return i < 0 ? [next, ...list] : list.map((c, j) => (j === i ? next : c));
}

export const toBackup = s => JSON.stringify({ app: 'hulur', v: 1, made: new Date().toISOString(), mine: s.mine, people: s.people }, null, 1);

// Adds what is missing and keeps the newer copy of what is in both.
export function mergeBackup(state, text) {
  let d;
  try { d = JSON.parse(text); } catch { return null; }
  if (d?.app !== 'hulur') return null;
  const merge = (ours, theirs) => {
    const all = new Map(ours.map(c => [c.id, c]));
    for (const c of cards(theirs)) if (!all.has(c.id) || all.get(c.id).updated < c.updated) all.set(c.id, c);
    return [...all.values()];
  };
  const people = merge(state.people, d.people).sort((a, b) => b.saved - a.saved);
  return { ...state, mine: merge(state.mine, d.mine), people };
}

export function search(people, query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return people.filter(p => {
    const hay = [p.name, p.title, p.company, p.remark, p.phone, p.email].join(' ').toLowerCase();
    return words.every(w => hay.includes(w));
  });
}
