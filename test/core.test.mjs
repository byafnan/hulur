import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { toVCard, parseScan, cleanUrl, intlPhone, findMatch, sameDetails, firstPhone, whatsappNumber } from '../src/contact.js';
import { cleanCard, load, save, upsert, toBackup, mergeBackup, search } from '../src/store.js';
import { makeQr, qrText, byteLength, EASY_BYTES, MAX_BYTES } from '../src/qr.js';
import { DESIGNS, designFor, artUrl } from '../src/designs.js';
import { STRINGS } from '../src/i18n.js';

const module = { exports: {} };
new Function('module', 'exports', readFileSync(new URL('../vendor/jsQR.js', import.meta.url), 'utf8'))(module, module.exports);
const jsQR = module.exports.default || module.exports;

const full = {
  name: "Nur Aisyah; Rahman, 陳", title: 'Designer \\ Maker', company: 'Kedai Kopi, Sdn; Bhd', phone: '+60 12-345 6789',
  email: 'aisyah@example.com', website: 'https://example.com', links: ['https://linkedin.com/in/aisyah', 'https://instagram.com/aisyah'],
};
const storage = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), m }; };

function scan(text, scale = 4) {
  const qr = makeQr(text), n = qr.getModuleCount(), size = (n + 8) * scale;
  const px = new Uint8ClampedArray(size * size * 4).fill(255);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const r = Math.floor(y / scale) - 4, c = Math.floor(x / scale) - 4;
    if (r >= 0 && c >= 0 && r < n && c < n && qr.isDark(r, c)) px.fill(0, (y * size + x) * 4, (y * size + x) * 4 + 3);
  }
  return jsQR(px, size, size)?.data;
}

test('a card survives the trip through a real QR code', () => {
  assert.deepEqual(parseScan(scan(toVCard(full))), full);
});

test('a logo is marked as a cut-out only when there is a logo', () => {
  const logo = 'data:image/png;base64,AAAA';
  assert.equal(cleanCard({ name: 'Ali', logo, cutout: true }).cutout, true);
  assert.equal(cleanCard({ name: 'Ali', logo }).cutout, false);
  assert.equal(cleanCard({ name: 'Ali', cutout: true }).cutout, false);
});

test('a name-only card works', () => {
  assert.equal(toVCard({ name: 'Ali', links: [], company: '' }), 'BEGIN:VCARD\r\nVERSION:3.0\r\nN:;Ali;;;\r\nFN:Ali\r\nEND:VCARD\r\n');
  assert.equal(parseScan(scan(toVCard({ name: 'Ali', links: [] }))).name, 'Ali');
});

test('a full card with five links still scans', () => {
  const links = ['a', 'b', 'c', 'd', 'e'].map(x => `https://linkedin.com/in/${x.repeat(30)}`);
  const text = toVCard({ ...full, links });
  assert.ok(byteLength(text) > EASY_BYTES);
  assert.deepEqual(parseScan(scan(text)).links, links);
});

test('an overfull card still makes a readable QR', () => {
  const links = ['a', 'b', 'c', 'd', 'e'].map(x => `https://example.com/${x.repeat(280)}`);
  const text = qrText(cleanCard({ ...full, website: links[0], links }));
  assert.ok(byteLength(text) <= MAX_BYTES);
  assert.equal(parseScan(scan(text)).name, full.name);
  makeQr(qrText(cleanCard(Object.fromEntries(Object.keys(full).map(k => [k, '陳'.repeat(120)])))));
});

test('blocked storage opens an empty wallet instead of crashing', () => {
  assert.deepEqual(load({ getItem() { throw new Error('blocked'); } }).people, []);
});

test('reads cards made by other apps', () => {
  const v21 = 'BEGIN:VCARD\r\nVERSION:2.1\r\nN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:=E9=99=B3;Wei;;;\r\nTEL;WORK;FAX:03111\r\nTEL;WORK:0321112222\r\nTEL;CELL:0123456789\r\nitem1.URL:www.shop.my\r\nEND:VCARD';
  const a = parseScan(v21);
  assert.equal(a.name, 'Wei 陳');
  assert.equal(a.phone, '0123456789');
  assert.equal(a.website, 'https://www.shop.my');
  const folded = parseScan('BEGIN:VCARD\nVERSION:4.0\nFN:Long\n  Name\nTEL;VALUE=uri:tel:+6011\nEND:VCARD');
  assert.equal(folded.name, 'Long Name');
  assert.equal(folded.phone, '+6011');
  assert.deepEqual(parseScan('MECARD:N:Rahman,Aisyah;TEL:0123;EMAIL:a@b.my;;').name, 'Aisyah Rahman');
});

test('links, WhatsApp codes and phone codes are saved, other text is refused', () => {
  assert.deepEqual(parseScan('https://www.linkedin.com/in/ali').links, ['https://www.linkedin.com/in/ali']);
  assert.equal(parseScan('https://wa.me/60123456789').phone, '+60123456789');
  assert.equal(parseScan('tel:+60123456789').phone, '+60123456789');
  for (const bad of ['hello', '', 'WIFI:S:x;;', 'javascript:alert(1)', 'upi://pay?x']) assert.equal(parseScan(bad), null, bad);
});

test('only web links are ever accepted', () => {
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'file:///c', 'nodots', 'https://a@evil.com', ' ']) assert.equal(cleanUrl(bad), '', bad);
  assert.equal(cleanUrl('example.com/me'), 'https://example.com/me');
  assert.equal(cleanUrl('example.com:8080/me'), 'https://example.com:8080/me');
});

test('phone numbers become international for WhatsApp', () => {
  assert.equal(intlPhone('012-345 6789'), '60123456789');
  assert.equal(intlPhone('+65 9123 4567'), '6591234567');
  assert.equal(intlPhone('0065 91234567'), '6591234567');
});

test('two numbers, spare zeros and landlines are handled', () => {
  assert.equal(firstPhone('012-345 6789 / 04-226 1234'), '0123456789');
  assert.equal(whatsappNumber('+60 (0)12-345 6789'), '60123456789');
  assert.equal(whatsappNumber('+65 9123 4567'), '6591234567');
  for (const p of ['04-226 1234', '1300 88 1234', '', '999']) assert.equal(whatsappNumber(p), '', p);
});

test('colleagues sharing an office number stay separate', () => {
  const arjun = cleanCard({ name: 'Arjun Nair', phone: '03-1234 5678', website: 'https://co.my' });
  assert.equal(findMatch(cleanCard({ name: 'Priya Das', phone: '03-1234 5678', website: 'https://co.my' }), [arjun]), undefined);
  assert.equal(findMatch(cleanCard({ name: 'arjun nair', phone: '019-999 9999' }), [arjun]), arjun);
  assert.equal(sameDetails(cleanCard({ name: 'Arjun Nair', phone: '019-999 9999' }), arjun), false);
});

test('rescanning finds the same person but not a colleague', () => {
  const p = cleanCard({ name: 'Ali', phone: '0123456789', website: 'https://co.my' });
  assert.equal(findMatch(cleanCard({ name: 'Ali B', phone: '+60123456789' }), [p]), p);
  assert.equal(findMatch(cleanCard({ name: 'Siti', phone: '0199999999', website: 'https://co.my' }), [p]), undefined);
  assert.equal(findMatch(cleanCard({ name: 'Nobody' }), [cleanCard({ name: 'Blank' })]), undefined);
});

test('saving, loading and damaged storage', () => {
  const s = storage();
  const state = load(s);
  state.people = upsert(state.people, { name: 'Ali', remark: 'Penang' });
  save(state, s);
  assert.equal(load(s).people[0].remark, 'Penang');
  s.setItem('hulur', '{broken');
  assert.deepEqual(load(s).people, []);
  assert.equal(s.getItem('hulur-damaged'), '{broken');
});

test('backup round trip merges and keeps the newer copy', () => {
  const old = cleanCard({ id: 'a', name: 'Old', updated: 1000 });
  const state = { ...load(storage()), people: [cleanCard({ id: 'a', name: 'New', updated: 2000 })] };
  const file = toBackup({ mine: [cleanCard({ id: 'm', name: 'Me' })], people: [old, cleanCard({ id: 'b', name: 'Extra' })] });
  const merged = mergeBackup(state, file);
  assert.deepEqual(merged.people.map(p => p.name).sort(), ['Extra', 'New']);
  assert.equal(merged.mine[0].name, 'Me');
  for (const bad of ['', '{}', 'null', '[1]']) assert.equal(mergeBackup(state, bad), null);
});

test('a hostile backup cannot smuggle in links or images', () => {
  const c = cleanCard({ name: 'x'.repeat(999), website: 'javascript:alert(1)', links: ['data:x', 5, null], logo: 'data:image/svg+xml;base64,AAAA', design: '__proto__', saved: 'soon' });
  assert.equal(c.name.length, 120);
  assert.deepEqual([c.website, c.links, c.logo], ['', [], '']);
  assert.ok(DESIGNS[c.design] && Number.isFinite(c.saved));
});

test('search covers remarks and needs every word', () => {
  const list = [cleanCard({ name: 'Ali', company: 'Kopi Co', remark: 'Penang workshop' }), cleanCard({ name: 'Siti' })];
  assert.equal(search(list, 'penang ali').length, 1);
  assert.equal(search(list, 'penang siti').length, 0);
  assert.equal(search(list, '  ').length, 2);
});

test('card text is readable on every design', () => {
  const lum = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  for (const [id, d] of Object.entries(DESIGNS)) {
    const [a, b] = [lum(d.text), lum(d.paper)].sort((x, y) => y - x);
    assert.ok((a + 0.05) / (b + 0.05) >= 4.5, id);
    assert.ok(!artUrl(id).includes('NaN'), id);
  }
  assert.equal(designFor('Ali'), designFor('Ali'));
});

test('English and Malay have the same text keys', () => {
  assert.deepEqual(Object.keys(STRINGS.ms).sort(), Object.keys(STRINGS.en).sort());
});

test('the dark mode choice is kept, and junk is ignored', () => {
  const read = theme => load({ getItem: () => JSON.stringify({ theme }) }).theme;
  assert.deepEqual(['dark', 'light', 'purple', 1].map(read), ['dark', 'light', '', '']);
});
