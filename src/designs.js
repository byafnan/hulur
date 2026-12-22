// Six card designs. Each is flat ink plus engraved line work, drawn by maths like the pattern on a stamp.
const W = 856, H = 540;
const f = n => n.toFixed(1);
const line = pts => 'M' + pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L');
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const curve = (n, fn, close) => line(range(n + 1, i => fn(i / n))) + (close ? 'Z' : '');
const TAU = Math.PI * 2;

const art = {
  // Hibiscus-like rosette
  kelopak: () => range(26, i => curve(300, t => {
    const a = t * TAU, k = i / 25;
    const r = 46 + 300 * k * (0.72 + 0.28 * Math.cos(5 * a + k * 1.5)) + 5 * k * Math.sin(40 * a);
    return [676 + r * Math.cos(a), 330 + r * Math.sin(a)];
  }, true)),
  // Sea swell
  ombak: () => range(30, i => curve(90, t => {
    const k = i / 29, x = t * W;
    return [x, 306 + 262 * k * k + 26 * k + (58 - 34 * k) * Math.sin(t * 7 + k * 2.4) * (0.35 + 0.65 * t) + 12 * Math.sin(t * 17 - k * 5)];
  })),
  // Rice terraces seen from above
  sawah: () => range(18, i => curve(200, t => {
    const a = t * TAU, r = 24 + i * 21;
    const d = 1 + 0.16 * Math.sin(3 * a + i * 0.09) + 0.08 * Math.sin(5 * a - i * 0.16);
    return [738 + r * d * Math.cos(a), 452 + r * d * 0.82 * Math.sin(a)];
  }, true)),
  // Moon kite
  wau: () => range(22, i => {
    const r = 262 - i * 9.5, cy = 262 + i * 7.5;
    return curve(140, t => [640 + r * Math.cos(t * TAU), cy + r * Math.sin(t * TAU)], true);
  }),
  // Woven diamonds
  songket: () => range(5, row => range(4, col => {
    const x = 500 + col * 112 + (row % 2) * 56, y = 30 + row * 120;
    return range(5, i => { const s = 54 - i * 11; return `M${x} ${f(y - s * 1.08)}L${x + s} ${y}L${x} ${f(y + s * 1.08)}L${x - s} ${y}Z`; }).join('');
  })).flat(),
  // A thin plaited band, and otherwise paper
  kosong: () => range(4, i => curve(240, t => [56 + t * (W - 112), H - 200 + 9 * Math.sin(t * TAU * 21 + i * TAU / 4)])),
};

export const DESIGNS = {
  ombak: { paper: '#0b4a46', ink: '#4f988c', text: '#f0f8f4', width: 2 },
  kelopak: { paper: '#ad2257', ink: '#f3a5bb', text: '#fff3f6', width: 1.7 },
  sawah: { paper: '#cfe0b1', ink: '#5e8a3a', text: '#1b2d12', width: 2 },
  wau: { paper: '#232a5c', ink: '#e5b14b', text: '#fff7e2', width: 1.8, serif: true },
  songket: { paper: '#5e1230', ink: '#d8a748', text: '#fcedd3', width: 2, serif: true },
  kosong: { paper: '#fbfdfb', ink: '#0b4a46', text: '#14231f', width: 1.5, serif: true },
};
export const DESIGN_IDS = Object.keys(DESIGNS);

// The art fades out behind the name and company so the lines never cut through words.
const fade = '<defs><radialGradient id="g"><stop offset=".45"/><stop offset="1" stop-opacity="0"/></radialGradient>'
  + `<mask id="m"><path fill="#fff" d="M0 0h${W}v${H}H0z"/><ellipse cx="170" cy="120" rx="430" ry="190" fill="url(#g)"/><ellipse cx="170" cy="482" rx="380" ry="92" fill="url(#g)"/></mask></defs>`;

export function artUrl(id) {
  const { ink, width } = DESIGNS[id];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${fade}<path mask="url(#m)" d="${art[id]().join('')}" fill="none" stroke="${ink}" stroke-width="${width}" stroke-linejoin="round"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

// The same person always gets the same design until you change it.
export function designFor(name) {
  let h = 7;
  for (const ch of name) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return DESIGN_IDS[h % DESIGN_IDS.length];
}
