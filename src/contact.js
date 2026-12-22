// Turns a card into the text inside a QR code, and back again.
import { hostOf } from './url.js';

export const FIELDS = ['name', 'title', 'company', 'phone', 'email', 'website'];
export const MAX_LINKS = 5;

const esc = s => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
const unesc = s => s.replace(/\\(.)/g, (_, c) => (c === 'n' || c === 'N' ? '\n' : c));
const parts = v => v.replace(/\\;/g, '\0').split(';').map(p => unesc(p.replace(/\0/g, '\\;')).trim());

export function toVCard(c) {
  return [
    'BEGIN:VCARD',
    'VERSION:3.0',
    // The whole name goes in the given-name slot: many Malaysian names have no surname to split off.
    `N:;${esc(c.name)};;;`,
    `FN:${esc(c.name)}`,
    c.company && `ORG:${esc(c.company)}`,
    c.title && `TITLE:${esc(c.title)}`,
    c.phone && `TEL;TYPE=CELL:${esc(c.phone)}`,
    c.email && `EMAIL:${esc(c.email)}`,
    ...[c.website, ...(c.links || [])].filter(Boolean).map(u => `URL:${u}`),
    'END:VCARD',
  ].filter(Boolean).join('\r\n') + '\r\n';
}

const SOCIAL = /(^|\.)(linkedin|instagram|facebook|tiktok|youtube|github|x|twitter|threads|behance|dribbble|medium|t|telegram|linktr|wa)\.(com|net|me|ee)$/;

// First ordinary site becomes the website. Social profiles are always links.
function spreadUrls(card, urls) {
  const good = [...new Set(urls.map(cleanUrl).filter(Boolean))];
  const site = good.find(u => !SOCIAL.test(hostOf(u)));
  card.website = site || '';
  card.links = good.filter(u => u !== site).slice(0, MAX_LINKS);
}

export function cleanUrl(text) {
  const s = String(text || '').trim();
  if (!s) return '';
  try {
    const u = new URL(/^[a-z][a-z\d+.-]*:/i.test(s) && !/^[^/:]+\.[^/:]+:\d/.test(s) ? s : 'https://' + s);
    return /^https?:$/.test(u.protocol) && u.hostname.includes('.') && !u.username ? u.href.replace(/\/$/, '') : '';
  } catch {
    return '';
  }
}

const blank = () => ({ name: '', title: '', company: '', phone: '', email: '', website: '', links: [] });

function decodeQP(s) {
  const bytes = [];
  for (let i = 0; i < s.length; i++) {
    const hex = s[i] === '=' && /^[\dA-F]{2}$/i.test(s.slice(i + 1, i + 3));
    if (hex) { bytes.push(parseInt(s.slice(i + 1, i + 3), 16)); i += 2; }
    else bytes.push(...new TextEncoder().encode(s[i]));
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

function fromVCard(text) {
  const card = blank();
  const urls = [];
  let mobile = false;
  let n = '';
  const lines = text.replace(/=\r?\n/g, '').replace(/\r?\n[ \t]/g, '').split(/\r\n|\r|\n/);
  for (const line of lines) {
    const at = line.indexOf(':');
    if (at < 0) continue;
    const head = line.slice(0, at).toUpperCase();
    const key = head.split(';')[0].split('.').pop();
    const raw = head.includes('QUOTED-PRINTABLE') ? decodeQP(line.slice(at + 1)) : line.slice(at + 1);
    const value = unesc(raw).trim();
    if (!value) continue;
    if (key === 'FN') card.name = value;
    else if (key === 'N') { const [last, first, mid] = parts(raw); n = [first, mid, last].filter(Boolean).join(' '); }
    else if (key === 'ORG') card.company = parts(raw)[0];
    else if (key === 'TITLE') card.title = value;
    else if (key === 'EMAIL') card.email ||= value;
    else if (key === 'URL') urls.push(value);
    else if (key === 'TEL' && !head.includes('FAX')) {
      const isMobile = /CELL|MOBILE/.test(head);
      if (!card.phone || (isMobile && !mobile)) card.phone = value.replace(/^tel:/i, '');
      mobile ||= isMobile;
    }
  }
  card.name ||= n || card.company;
  spreadUrls(card, urls);
  return card;
}

function fromMeCard(text) {
  const card = blank();
  const urls = [];
  for (const m of text.slice(7).matchAll(/([A-Z-]+):((?:\\.|[^;\\])*);/gi)) {
    const value = unesc(m[2]).trim();
    const key = m[1].toUpperCase();
    if (key === 'N') card.name = value.split(',').map(s => s.trim()).reverse().join(' ');
    else if (key === 'TEL') card.phone ||= value;
    else if (key === 'EMAIL') card.email ||= value;
    else if (key === 'ORG') card.company = value;
    else if (key === 'URL') urls.push(value);
  }
  spreadUrls(card, urls);
  return card;
}

// Returns a card, or null when the QR holds no contact details.
export function parseScan(text) {
  const s = String(text || '').trim();
  if (/^BEGIN:VCARD/i.test(s)) return fromVCard(s);
  if (/^MECARD:/i.test(s)) return fromMeCard(s);
  const card = blank();
  const phone = s.match(/^tel:(\+?[\d\s().-]{5,})$/i) || s.match(/^https?:\/\/(?:wa\.me|api\.whatsapp\.com\/send\/?\?phone=)\/?(\d{7,15})\b/i);
  if (phone) return { ...card, phone: /^tel/i.test(s) ? phone[1] : '+' + phone[1] };
  if (/^https?:\/\//i.test(s) && cleanUrl(s)) {
    spreadUrls(card, [s]);
    return card;
  }
  return null;
}

// "012-345 6789 / 04-226 1234" holds two numbers and "+60 (0)12" a spare zero. Dial the first, cleanly.
export const firstPhone = phone => String(phone || '').split(/[/,;]|\bext?\b|\bor\b/i)[0].replace(/^(\s*\+.*?)\(0\)/, '$1').replace(/[^\d+]/g, '');

// shortcut: a leading 0 is read as a Malaysian number, add a country setting when people elsewhere use it.
export function intlPhone(phone) {
  const d = firstPhone(phone);
  if (d.startsWith('+')) return d.slice(1).replace(/\D/g, '');
  if (d.startsWith('00')) return d.slice(2);
  return d.startsWith('0') ? '6' + d : d;
}

// Malaysian landlines and 1300/1800 lines are left out because WhatsApp rarely answers there.
export function whatsappNumber(phone) {
  const d = intlPhone(phone);
  return d.length < 8 || /^1[38]00/.test(d) || /^60[^1]/.test(d) ? '' : d;
}

const words = name => name.toLowerCase().split(/\s+/).filter(Boolean);
function namesAgree(a, b) {
  const [short, long] = [words(a), words(b)].sort((x, y) => x.length - y.length);
  return short.every(w => long.includes(w));
}

// Same email, same profile link, or same number with a name that fits. Colleagues can share an office number.
export function sameDetails(a, b) {
  const phone = intlPhone(a.phone);
  const email = a.email.toLowerCase();
  const urls = [a.website, ...a.links].filter(Boolean);
  return !!(email && b.email.toLowerCase() === email) || b.links.some(u => urls.includes(u))
    || !!(phone && intlPhone(b.phone) === phone && namesAgree(a.name, b.name));
}

export const findMatch = (card, list) => list.find(p => sameDetails(card, p))
  || list.find(p => card.name && p.name.toLowerCase() === card.name.toLowerCase());
