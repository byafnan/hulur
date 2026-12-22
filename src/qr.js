import qrcode from '../vendor/qrcode.mjs';
import { toVCard } from './contact.js';

const encoder = new TextEncoder();
qrcode.stringToBytes = s => [...encoder.encode(s)];

export const EASY_BYTES = 400; // past this, older cameras start to struggle
export const MAX_BYTES = 1000; // past this, phones cannot read it off a screen
export const byteLength = text => encoder.encode(text).length;

// A restored backup can hold more than a QR allows. Drop the last links rather than fail to open.
export function qrText(card) {
  const links = [card.website, ...card.links].filter(Boolean);
  let text = toVCard(card);
  while (byteLength(text) > MAX_BYTES && links.length) {
    links.pop();
    text = toVCard({ ...card, website: '', links });
  }
  return text;
}

export function makeQr(text) {
  const qr = qrcode(0, 'M');
  qr.addData(text, 'Byte');
  qr.make();
  return qr;
}

// Path of dark squares, with the four-square quiet border every scanner needs.
export function qrPath(text) {
  const qr = makeQr(text), n = qr.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (!qr.isDark(y, x)) continue;
    const start = x;
    while (x + 1 < n && qr.isDark(y, x + 1)) x++;
    d += `M${start + 4} ${y + 4}h${x - start + 1}v1h-${x - start + 1}z`;
  }
  return { d, size: n + 8 };
}
