// Camera and photo reading. Frames are read on this phone and thrown away.
import { h, sheet, button, toast } from './ui.js';
import { t } from './i18n.js';

function read(source, w, height, max) {
  const k = Math.min(1, max / Math.max(w, height));
  const canvas = read.canvas ||= document.createElement('canvas');
  canvas.width = Math.round(w * k);
  canvas.height = Math.round(height * k);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(data, canvas.width, canvas.height)?.data;
}

// onText returns true when the code was useful, which closes the scanner.
export function openScanner(onText, onType) {
  let stream, timer, closed = false, lastBad = '';
  const video = h('video', { playsinline: true, muted: true, autoplay: true, 'aria-label': t('scanHint') });
  const status = h('p', { class: 'scan-status', role: 'status' }, t('starting'));
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: fromPhoto });
  const dialog = sheet(t('scanTitle'), () => [
    h('div', { class: 'finder' }, video),
    status, file, button(t('scanPhoto'), () => file.click(), { ic: 'picture' }), button(t('type'), () => { dialog.close(); onType(); }, { ic: 'type' }),
  ], { cls: 'scanner', onclose: stop });

  function stop() {
    closed = true;
    clearTimeout(timer);
    stream?.getTracks().forEach(track => track.stop());
  }
  function accept(text) {
    if (onText(text, dialog)) return true;
    if (text !== lastBad) toast(t('notContact'));
    lastBad = text;
    return false;
  }
  function tick() {
    if (closed) return;
    if (video.readyState >= 2) {
      const text = read(video, video.videoWidth, video.videoHeight, 720);
      if (text && accept(text)) return;
    }
    timer = setTimeout(tick, 120);
  }
  async function fromPhoto() {
    const [photo] = file.files;
    file.value = '';
    if (!photo) return;
    let text;
    try {
      const img = await createImageBitmap(photo);
      text = read(img, img.width, img.height, 1000) || read(img, img.width, img.height, 2200);
    } catch { /* not a picture, handled as nothing found */ }
    if (closed) return;
    if (text) accept(text); else toast(t('noQrInPhoto'));
  }

  (async () => {
    try {
      if (!navigator.mediaDevices) throw new DOMException('', 'NotFoundError');
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } });
      if (closed) return stop();
      video.srcObject = stream;
      await video.play();
      status.textContent = t('scanHint');
      tick();
    } catch (e) {
      if (closed) return;
      dialog.classList.add('no-camera');
      status.textContent = t(e.name === 'NotAllowedError' ? 'camDenied' : 'camNone');
    }
  })();
}
