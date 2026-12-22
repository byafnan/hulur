import { t, setLang, STRINGS } from './i18n.js';
import { toVCard, parseScan, findMatch, sameDetails, firstPhone, whatsappNumber, cleanUrl, MAX_LINKS } from './contact.js';
import { load, save, upsert, cleanCard, toBackup, mergeBackup, search, REMIND_AFTER } from './store.js';
import { DESIGNS, DESIGN_IDS, artUrl } from './designs.js';
import { qrPath, qrText, byteLength, EASY_BYTES, MAX_BYTES } from './qr.js';
import { h, svg, button, iconButton, icon, installArt, cardEl, skySwitch, field, sheet, toast, giveFile, longDate } from './ui.js';
import { openScanner } from './scan.js';
import { hostOf } from './url.js';

let state = load();
let query = '';
let justSaved = '';
let installPrompt;
const app = document.getElementById('app');
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isAndroid = /android/i.test(navigator.userAgent);
const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) || (/mac/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

// Returns false, and changes nothing, if the phone refused to store it.
function commit(change) {
  const next = { ...state, ...change };
  try { save(next); } catch { toast(t('full')); return false; }
  state = next;
  render();
  return true;
}

function applyLang() {
  const lang = state.lang || (navigator.language.toLowerCase().startsWith('ms') ? 'ms' : 'en');
  setLang(lang);
  document.documentElement.lang = lang;
}

const systemDark = matchMedia('(prefers-color-scheme: dark)');
const isDark = () => (state.theme ? state.theme === 'dark' : systemDark.matches);
function applyTheme() {
  document.documentElement.dataset.theme = isDark() ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]').content = isDark() ? '#0d1b19' : '#dce7e0';
  app.querySelector('.sky')?.setAttribute('aria-checked', isDark());
}
// No redraw here, so the sun has time to set. The choice still works for this visit if it cannot be stored.
function flipTheme() {
  state = { ...state, theme: isDark() ? 'light' : 'dark' };
  try { save(state); } catch { /* shown until the app closes */ }
  // The page fades as one picture, so words never sit on a half-changed background.
  if (document.startViewTransition) document.startViewTransition(applyTheme); else applyTheme();
}

const slug = name => name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'card';

/* Home */

function qrSvg(card, label) {
  const { d, size } = qrPath(qrText(card));
  return svg('svg', { viewBox: `0 0 ${size} ${size}`, class: 'qr', role: 'img', 'aria-label': label, 'shape-rendering': 'crispEdges' }, svg('path', { d }));
}

function mySlide(card, i) {
  return h('article', { class: 'mine', 'aria-label': state.mine.length > 1 ? t('cardOf', { n: i + 1, all: state.mine.length }) : card.name },
    cardEl(card),
    h('div', { class: 'handover' },
      h('button', { type: 'button', class: 'qr-btn', 'data-k': `qr-${card.id}`, onclick: () => bigQr(card) }, qrSvg(card, `QR, ${card.name}`), h('span', {}, t('showQr'))),
      h('div', { class: 'row' },
        button(t('edit'), () => editCard(card, true), { ic: 'type', 'data-k': `edit-${card.id}` }),
        button(t('savePicture'), () => savePicture(card), { ic: 'download' }),
        button(t('newCard'), () => editCard({}, true), { ic: 'plus' }))));
}

function bigQr(card) {
  let lock;
  navigator.wakeLock?.request('screen').then(l => { lock = l; }).catch(() => {});
  sheet(card.name, () => [qrSvg(card, `QR, ${card.name}`), h('p', { class: 'lead' }, t('bigQrNote'))], { cls: 'big-qr', onclose: () => lock?.release() });
}

async function savePicture(card) {
  await document.fonts.ready;
  const { paper, text, serif } = DESIGNS[card.design];
  const { d, size } = qrPath(qrText(card));
  const canvas = h('canvas', { width: 1080, height: 1440 });
  const c = canvas.getContext('2d');
  // Same layout as the card on screen, so the art fades out behind the words here too.
  c.fillStyle = paper; c.fillRect(0, 0, 1080, 681);
  const art = new Image();
  art.src = artUrl(card.design).slice(5, -2);
  await art.decode();
  c.drawImage(art, 0, 0, 1080, 681);
  c.fillStyle = '#fff'; c.fillRect(0, 681, 1080, 759);
  c.fillStyle = card.design === 'kosong' ? '#b9cabf' : '#dce7e0';
  for (let x = 18; x < 1080; x += 36) { c.beginPath(); c.arc(x, 681, 9, 0, 7); c.fill(); }
  c.fillStyle = text; c.textBaseline = 'top'; c.shadowColor = paper; c.shadowBlur = 14;
  // Wraps the words, shrinking them until they fit two lines. Returns the height used.
  const write = (words, y, px, weight, width, face = 'Alegreya Sans', fromBottom) => {
    if (!words) return 0;
    let lines;
    do {
      c.font = `${weight} ${px}px "${face}", sans-serif`;
      lines = words.split(' ').reduce((all, word) => {
        const longer = `${all.at(-1)} ${word}`.trim();
        return c.measureText(longer).width <= width ? [...all.slice(0, -1), longer] : [...all, word];
      }, ['']).filter(Boolean);
    } while ((lines.length > 2 || lines.some(l => c.measureText(l).width > width)) && (px -= 3) > 24);
    const step = px * 1.08;
    // Drawn three times so the glow behind long words is strong enough to hide the art.
    for (let n = 0; n < 3; n++) lines.forEach((l, i) => c.fillText(l, 70, (fromBottom ? y - lines.length * step : y) + i * step, width));
    return lines.length * step;
  };
  const used = write(card.name, 64, 97, serif ? 700 : 800, 695, serif ? 'Alegreya' : 'Alegreya Sans');
  write(card.title, 64 + used + 10, 54, 400, 695);
  write(card.company, 622, 54, 700, 626, 'Alegreya Sans', true);
  c.shadowBlur = 0;
  c.fillStyle = '#000'; c.translate(185, 710); c.scale(710 / size, 710 / size); c.fill(new Path2D(d));
  const blob = await new Promise(done => canvas.toBlob(done, 'image/png'));
  if (await giveFile(blob, `hulur-${slug(card.name)}.png`)) toast(t('pictureSaved'));
}

function installNote(title = 'installTitle') {
  if (standalone) return null;
  return h('section', { class: 'note' }, h('h2', {}, t(title)),
    installPrompt && installNow(),
    (isIos || isAndroid || !installPrompt) && h('p', {}, t(isIos ? 'installIos' : isAndroid ? 'installAndroid' : 'installMenu')));
}

const installNow = () => button(t('installButton'), async () => { installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; render(); });

// Both phones are listed even once Hulur is installed, so you can help someone with the other kind.
const installHelp = () => h('section', {}, h('h2', {}, t('installHelp')), !standalone && installPrompt && installNow(),
  h('h3', {}, 'iPhone'), h('p', {}, t('installIos')), h('h3', {}, 'Android'), h('p', {}, t('installAndroid')));

function welcome() {
  const sample = { ...cleanCard({ name: t('sampleName'), title: t('sampleTitle'), company: t('sampleCompany') }), design: 'ombak' };
  return h('section', { class: 'welcome' },
    h('figure', {}, cardEl(sample), h('figcaption', {}, t('sample'))),
    h('h1', {}, t('tagline')), h('p', { class: 'lead' }, t('introText')),
    installNote(),
    h('div', { class: 'actions' }, button(t('makeCard'), () => editCard({}, true), { kind: 'primary' }), restoreButton()));
}

function peopleList() {
  const found = search(state.people, query);
  if (!found.length) return h('div', { class: 'empty' }, h('p', {}, t('noMatch', { q: query })), button(t('clear'), () => { query = ''; render(); }));
  return h('ul', { class: 'stack' }, found.map(p =>
    h('li', { class: p.id === justSaved ? 'fresh' : '' }, h('button', { type: 'button', class: 'card-btn', 'data-k': p.id, onclick: () => person(p.id) }, cardEl(p, { stamp: true })))));
}

function peopleSection() {
  const { people, sinceBackup } = state;
  let list = people.length ? peopleList() : h('p', { class: 'empty' }, t('noPeople'));
  const box = h('input', { type: 'search', placeholder: t('search'), 'aria-label': t('search'), autocomplete: 'off' });
  box.value = query;
  const status = h('p', { class: 'sr', role: 'status' });
  let wait;
  box.addEventListener('input', () => {
    query = box.value;
    clearTimeout(wait);
    wait = setTimeout(() => {
      const next = peopleList();
      list.replaceWith(next);
      list = next;
      status.textContent = query.trim() ? t('found', { n: list.querySelectorAll('li').length }) : '';
    }, 120);
  });
  return h('section', { class: 'people' },
    h('h2', {}, t('people'), people.length > 0 && h('span', { class: 'count' }, ` ${people.length}`)),
    sinceBackup >= REMIND_AFTER && h('div', { class: 'note slim' }, h('p', {}, t('remind', { n: sinceBackup })), button(t('backupNow'), backUp)),
    people.length > 0 && box, status, list,
    (isIos || isAndroid) && state.mine.length > 0 && installNote('installLater'));
}

function render() {
  const scrolled = app.querySelector('.carousel')?.scrollLeft || 0;
  const { mine } = state;
  document.title = 'Hulur';
  app.replaceChildren(
    h('header', { class: 'top' }, h('p', { class: 'wordmark' }, 'Hulur'), h('div', { class: 'top-tools' }, skySwitch(t('dark'), isDark(), flipTheme), iconButton(t('settings'), 'gear', settings, { 'data-k': 'settings' }))),
    h('main', { class: mine.length ? 'has-mine' : '' },
      mine.length ? h('section', { class: 'me' },
        h('h1', { class: 'sr' }, t('newMine')),
        h('div', { class: 'carousel', tabindex: mine.length > 1 ? '0' : null }, mine.map(mySlide)),
        mine.length > 1 && h('div', { class: 'dots', 'aria-hidden': 'true' }, mine.map((_, i) => h('i', { class: i ? '' : 'on' })))) : welcome(),
      (mine.length > 0 || state.people.length > 0) && peopleSection()),
    h('nav', { class: 'dock' }, button(t('scan'), scanCard, { kind: mine.length ? 'primary' : 'plain', ic: 'scan' }), button(t('type'), quickAdd, { ic: 'type' })));
  const car = app.querySelector('.carousel');
  if (car) {
    car.scrollLeft = scrolled;
    const dots = app.querySelectorAll('.dots i');
    car.addEventListener('scroll', () => { const at = Math.round(car.scrollLeft / car.clientWidth); dots.forEach((d, i) => d.classList.toggle('on', i === at)); }, { passive: true });
  }
  justSaved = '';
}

/* Saving other people */

function addPerson(card) {
  const next = cleanCard({ ...card, id: '', saved: Date.now() });
  justSaved = next.id;
  query = '';
  return commit({ people: [next, ...state.people], sinceBackup: state.sinceBackup + 1 }) && next;
}

function scanCard() {
  openScanner((text, scanner) => {
    const found = parseScan(text);
    if (!found) return false;
    const card = cleanCard(found);
    if (state.mine.some(m => sameDetails(card, m))) { scanner.close(); toast(t('ownCard')); return true; }
    scanner.close();
    review(card);
    return true;
  }, quickAdd);
}

function review(card) {
  const match = findMatch(card, state.people);
  const nameless = !card.name;
  let typed = '', done = false;
  sheet(t('foundTitle'), dialog => {
    const holder = h('div', {}, cardEl({ ...card, name: card.name || '…' }, { stamp: true }));
    const name = nameless && field('name', { label: t('name'), optional: false, hint: t('linkOnly'), maxlength: '120', autocapitalize: 'words', onedit: v => holder.replaceChildren(cardEl({ ...card, name: v || '…' }, { stamp: true })) });
    const remark = field('remark', { label: t('remark'), hint: t('remarkHint'), rows: '2', maxlength: '1000', onedit: v => { typed = v.trim(); } });
    const finish = ok => { if (ok) { done = true; dialog.close(); scrollToPeople(); toast(t('saved')); } };
    const add = () => {
      if (name && !name.input.value.trim()) { name.setError(t('needName')); name.input.focus(); return; }
      finish(addPerson({ ...card, name: name ? name.input.value : card.name, design: '', remark: remark.input.value }));
    };
    const update = () => {
      // Keep whatever the new QR leaves out.
      const fresh = Object.fromEntries(Object.entries(found(card)).filter(([, v]) => v.length));
      const note = [match.remark, remark.input.value.trim()].filter(Boolean).join('\n');
      finish(commit({ people: upsert(state.people, { ...match, ...fresh, remark: note }) }));
    };
    return [holder, details(card), name?.el, match && h('p', { class: 'note slim' }, t('already', { name: match.name })), remark.el,
      h('div', { class: 'actions' }, match ? [button(t('update'), update, { kind: 'primary' }), button(t('saveNew'), add)] : button(t('save'), add, { kind: 'primary' }))];
  }, { canLeave: () => done || !typed || confirm(t('discard')) });
}
const found = ({ name, title, company, phone, email, website, links }) => ({ name, title, company, phone, email, website, links });

function scrollToPeople() {
  app.querySelector('.people')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

function quickAdd() {
  sheet(t('quickTitle'), dialog => {
    const name = field('name', { label: t('name'), optional: false, maxlength: '120', autocomplete: 'off', autocapitalize: 'words', enterkeyhint: 'next' });
    const phone = field('phone', { label: t('phone'), type: 'tel', maxlength: '40', autocomplete: 'off', enterkeyhint: 'done' });
    name.input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && name.input.value.trim() && !phone.input.value) { e.preventDefault(); phone.input.focus(); } });
    return h('form', { novalidate: true, onsubmit: e => {
      e.preventDefault();
      if (!name.input.value.trim()) { name.setError(t('needName')); name.input.focus(); return; }
      const typed = cleanCard({ name: name.input.value, phone: phone.input.value });
      if (findMatch(typed, state.people)) { dialog.close(); review(typed); return; }
      const card = addPerson(typed);
      if (!card) return;
      dialog.close();
      sheet(t('saved'), done => [cardEl(card, { stamp: true }), h('h2', {}, t('thanks', { name: card.name })), h('p', { class: 'lead' }, t('thanksHint')),
        h('div', { class: 'actions' }, button(t('done'), () => { done.close(); scrollTo(0, 0); }, { kind: 'primary' }), button(t('addMore'), () => { done.close(); editCard(card, false); }))]);
    } }, h('p', { class: 'lead' }, t('quickHint')), name.el, phone.el, h('div', { class: 'actions' }, h('button', { class: 'btn primary' }, t('save'))));
  });
}

/* One person */

function details(card) {
  const rows = [
    card.phone && [t('phone'), h('a', { href: `tel:${firstPhone(card.phone)}` }, card.phone)],
    card.email && [t('email'), h('a', { href: `mailto:${encodeURIComponent(card.email).replace('%40', '@')}` }, card.email)],
    card.website && [t('website'), webLink(card.website)],
    card.links.length && [t('links'), card.links.map(webLink)],
  ].filter(Boolean);
  return rows.length ? h('dl', {}, rows.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))) : null;
}
const webLink = u => h('a', { href: u, target: '_blank', rel: 'noopener noreferrer' }, hostOf(u) + new URL(u).pathname.replace(/\/$/, ''));

function person(id) {
  const card = state.people.find(p => p.id === id);
  if (!card) return;
  const me = state.mine[0]?.name;
  const hello = t(me ? 'hello' : 'helloNoMe', { name: card.name, me });
  const link = (label, ic, href, blank) => h('a', { class: 'btn', href, ...(blank && { target: '_blank', rel: 'noopener noreferrer' }) }, icon(ic), h('span', {}, label));
  sheet(card.name, dialog => {
    const remark = field('remark', { label: t('remark'), value: card.remark, hint: t('remarkHint'), rows: '3', maxlength: '1000' });
    const keep = () => {
      const now = state.people.find(p => p.id === id);
      if (now && now.remark !== remark.input.value.trim()) commit({ people: upsert(state.people, { ...now, remark: remark.input.value }) });
    };
    remark.input.addEventListener('change', keep);
    dialog.addEventListener('close', keep);
    let wait;
    remark.input.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(keep, 400); });
    const wa = whatsappNumber(card.phone);
    return [cardEl(card, { stamp: true }), h('p', { class: 'met' }, t('met', { date: longDate(card.saved) })),
      (card.phone || card.email) && h('div', { class: 'row' },
        wa && link(t('whatsapp'), 'chat', `https://wa.me/${wa}?text=${encodeURIComponent(hello)}`, true),
        card.phone && link(t('call'), 'phone', `tel:${firstPhone(card.phone)}`),
        card.email && link(t('mail'), 'mail', `mailto:${encodeURIComponent(card.email).replace('%40', '@')}`)),
      details(card), remark.el,
      h('div', { class: 'actions' },
        button(t('toContacts'), () => giveFile(new Blob([toVCard(card)], { type: 'text/vcard' }), `${slug(card.name)}.vcf`), { ic: 'person' }),
        button(t('edit'), () => { keep(); dialog.close(); editCard(state.people.find(p => p.id === id), false); }, { ic: 'type' }),
        button(t('deleteCard'), () => {
          if (!confirm(t('deleteAsk', { name: card.name }))) return;
          if (commit({ people: state.people.filter(p => p.id !== id) })) { dialog.close(); toast(t('deleted')); }
        }, { kind: 'danger' }))];
  });
}

/* Make or edit a card */

async function readLogo(file) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 256 / Math.max(img.width, img.height));
  const canvas = h('canvas', { width: Math.max(1, Math.round(img.width * k)), height: Math.max(1, Math.round(img.height * k)) });
  const c = canvas.getContext('2d');
  c.drawImage(img, 0, 0, canvas.width, canvas.height);
  const clear = (x, y) => c.getImageData(x, y, 1, 1).data[3] < 16;
  const [r, b] = [canvas.width - 1, canvas.height - 1];
  return { logo: canvas.toDataURL('image/png'), cutout: clear(0, 0) && clear(r, 0) && clear(0, b) && clear(r, b) };
}

function editCard(original, isMine) {
  const isNew = !original.id;
  const list = isMine ? 'mine' : 'people';
  const draft = cleanCard({ design: isMine ? DESIGN_IDS[state.mine.length % DESIGN_IDS.length] : '', ...original });
  const before = JSON.stringify(draft);
  let leaving = false;
  const canLeave = () => leaving || JSON.stringify(draft) === before || confirm(t('discard'));

  sheet(t(!isMine ? 'editTheirs' : isNew ? 'newMine' : 'editMine'), dialog => {
    const preview = h('div', { class: 'preview' });
    const dense = h('p', { class: 'note slim', role: 'status' });
    const refresh = () => {
      preview.replaceChildren(cardEl({ ...draft, name: draft.name || t('sampleName') }, { stamp: !isMine }));
      const crowded = isMine && byteLength(toVCard(draft)) > EASY_BYTES;
      dense.textContent = crowded ? t('dense') : '';
      dense.hidden = !crowded;
    };
    const make = (key, attrs = {}) => field(key, { label: t(key), value: draft[key], maxlength: '120', autocomplete: 'off', onedit: v => { draft[key] = v.trim(); refresh(); }, ...attrs });
    const auto = (own, other = 'off') => (isMine ? own : other);
    const f = {
      name: make('name', { optional: false, autocomplete: auto('name'), autocapitalize: 'words' }),
      title: make('title', { autocomplete: auto('organization-title') }),
      company: make('company', { autocomplete: auto('organization') }),
      phone: make('phone', { type: 'tel', autocomplete: auto('tel'), hint: isMine && t('phoneNote') }),
      email: make('email', { type: 'email', autocomplete: auto('email') }),
      website: make('website', { type: 'url', inputmode: 'url', maxlength: '300' }),
    };

    const linkBox = h('div', { class: 'links' });
    let linkFields = [];
    const drawLinks = focus => {
      linkFields = draft.links.map((u, i) => {
        const x = field(`link${i}`, { label: t('link', { n: i + 1 }), optional: false, value: u, type: 'url', inputmode: 'url', maxlength: '300', onedit: v => { draft.links[i] = v.trim(); refresh(); } });
        x.el.append(h('div', { class: 'link-tools' },
          i > 0 && iconButton(t('moveUp', { n: i + 1 }), 'up', () => { [draft.links[i - 1], draft.links[i]] = [draft.links[i], draft.links[i - 1]]; drawLinks(i - 1); }),
          iconButton(t('removeLink', { n: i + 1 }), 'close', () => { draft.links.splice(i, 1); drawLinks(); })));
        return x;
      });
      linkBox.replaceChildren(...linkFields.map(x => x.el), draft.links.length < MAX_LINKS ? button(t('addLink'), () => { draft.links.push(''); drawLinks(draft.links.length - 1); }, { ic: 'plus' }) : '');
      if (focus !== undefined) linkFields[focus].input.focus(); else if (dialog.open) linkBox.querySelector('.btn')?.focus();
      refresh();
    };

    const pick = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => {
      const [file] = pick.files;
      pick.value = '';
      if (!file) return;
      try { const read = cleanCard(await readLogo(file)); draft.logo = read.logo; draft.cutout = read.cutout; } catch { draft.logo = ''; }
      if (!draft.logo) toast(t('logoBad'));
      drawLogo();
    } });
    const logoRow = h('div', { class: 'row' });
    const drawLogo = () => {
      logoRow.replaceChildren(button(t('logoAdd'), () => pick.click(), { ic: 'picture' }), draft.logo ? button(t('logoRemove'), () => { draft.logo = ''; drawLogo(); }) : '');
      refresh();
    };

    const submit = e => {
      e.preventDefault();
      const links = draft.links.map(u => u.trim());
      const problems = [
        [f.name, !draft.name && 'needName'],
        [f.email, draft.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email) && 'badEmail'],
        [f.website, draft.website && !cleanUrl(draft.website) && 'badUrl'],
        ...linkFields.map((x, i) => [x, links[i] && !cleanUrl(links[i]) && 'badUrl']),
      ].filter(([, msg]) => msg);
      problems.forEach(([x, msg]) => x.setError(t(msg)));
      if (problems.length) { problems[0][0].input.focus(); problems[0][0].el.scrollIntoView({ block: 'center' }); return; }
      if (isMine && byteLength(toVCard(cleanCard(draft))) > MAX_BYTES) { toast(t('tooFull')); return; }
      const next = upsert(state[list], draft);
      // A new card of yours joins the end, so the main one stays first.
      if (isMine && isNew) next.push(next.shift());
      if (!commit({ [list]: next })) return;
      if (isMine && isNew) navigator.storage?.persist?.();
      leaving = true;
      dialog.close();
      if (isMine) scrollTo(0, 0);
      toast(t('saved'));
    };

    drawLinks();
    drawLogo();
    return h('form', { novalidate: true, onsubmit: submit },
      preview,
      f.name.el, f.title.el, f.company.el,
      h('fieldset', { class: 'designs' }, h('legend', {}, t('design')), DESIGN_IDS.map(id => h('label', { class: `swatch d-${id}` },
        h('input', { type: 'radio', name: 'design', value: id, checked: draft.design === id, onchange: () => { draft.design = id; refresh(); } }), h('span', {}, t(id))))),
      f.phone.el, f.email.el, f.website.el,
      h('fieldset', { class: 'group' }, h('legend', {}, t('links'), h('span', { class: 'opt' }, ` ${t('optional')}`)), h('p', { class: 'hint' }, t('linkHint')), linkBox),
      dense,
      isMine && h('fieldset', { class: 'group' }, h('legend', {}, t('logo'), h('span', { class: 'opt' }, ` ${t('optional')}`)), logoRow, pick, h('p', { class: 'hint' }, t('logoNote'))),
      isMine && !isNew && state.mine.length > 1 && (state.mine[0].id === draft.id ? h('p', { class: 'hint' }, t('isMain'))
        : button(t('makeMain'), e => {
          if (!commit({ mine: [state.mine.find(c => c.id === draft.id), ...state.mine.filter(c => c.id !== draft.id)] })) return;
          app.querySelector('.carousel').scrollLeft = 0;
          e.currentTarget.replaceWith(h('p', { class: 'hint', role: 'status' }, t('isMain')));
        })),
      isMine && !isNew && button(t('deleteCard'), () => {
        if (!confirm(t('deleteAsk', { name: original.name }))) return;
        if (commit({ mine: state.mine.filter(c => c.id !== draft.id) })) { leaving = true; dialog.close(); toast(t('deleted')); }
      }, { kind: 'danger' }),
      h('div', { class: 'actions stick' }, h('button', { class: 'btn primary' }, t('save'))));
  }, { canLeave });
}

/* Settings */

async function backUp() {
  const file = new Blob([toBackup(state)], { type: 'application/json' });
  if (!await giveFile(file, `hulur-backup-${new Date().toISOString().slice(0, 10)}.json`)) return;
  commit({ sinceBackup: 0 });
  toast(t('backedUp'));
}

function restoreButton() {
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => {
    const [f] = file.files;
    file.value = '';
    if (!f) return;
    const merged = mergeBackup(state, await f.text());
    if (!merged) toast(t('badBackup'));
    else if (commit(merged)) toast(t('restored', { n: merged.people.length }));
  } });
  return h('div', { class: 'actions' }, button(t('restore'), () => file.click()), file);
}

function settings() {
  sheet(t('settings'), dialog => {
    return [
      h('fieldset', { class: 'langs' }, h('legend', {}, t('language')), Object.keys(STRINGS).map(l => h('label', {},
        h('input', { type: 'radio', name: 'lang', checked: document.documentElement.lang === l, onchange: () => { if (!commit({ lang: l })) return; applyLang(); render(); dialog.close(); settings(); } }),
        h('span', { lang: l }, l === 'en' ? 'English' : 'Bahasa Melayu')))),
      h('section', {}, h('h2', {}, t('backup')), h('p', {}, t('backupText')), h('div', { class: 'actions' }, button(t('backupNow'), backUp, { kind: 'primary' }), restoreButton())),
      h('section', {}, h('h2', {}, t('privacy')), h('p', {}, t('privacyText'))),
      installHelp()];
  }, { returnTo: 'settings' });
}

/* Start */

addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; if (!document.querySelector('dialog[open]')) render(); });
addEventListener('storage', e => { if (e.key === 'hulur') { state = load(); applyLang(); applyTheme(); render(); } });

systemDark.addEventListener('change', applyTheme);
installArt();
applyLang();
applyTheme();
render();
if (state.damaged) toast(t('damaged'));
if ('serviceWorker' in navigator && !['localhost', '127.0.0.1'].includes(location.hostname) || location.search === '?sw') navigator.serviceWorker.register('sw.js');
